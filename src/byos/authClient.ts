import { createLocalizedError } from '../domain'
import {
  hasS3Credentials,
  loadByosConfig,
  saveByosConfig,
  type AuthMethod,
  type ByosConfig,
  type RemoteProviderType,
} from './config'
import {
  clearAuthToken,
  getStoredAuthToken,
  handlePkceCallback,
  isTokenExpired,
  refreshAccessToken,
  startPkceLogin,
  type OAuthToken,
} from './oauthPkce'
import { RemoteApiError } from './remoteStorage'
import {
  clearReusableS3Credentials,
  resolveReusableS3Credentials,
} from './s3Credentials'

function isSameAuthToken(a: OAuthToken, b: OAuthToken): boolean {
  return (
    a.access_token === b.access_token &&
    a.refresh_token === b.refresh_token &&
    a.expires_at === b.expires_at
  )
}

function getErrorStatus(error: unknown): number | null {
  if (error instanceof RemoteApiError) {
    return error.status
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number'
  ) {
    return (error as { status: number }).status
  }
  return null
}

function isAuthRevocationError(
  error: unknown,
  targetToken: OAuthToken,
): boolean {
  if (!targetToken.refresh_token) {
    return true
  }
  const status = getErrorStatus(error)
  return status === 400 || status === 401
}

/**
 * 認証方式（OAuth PKCE / PAT / SigV4 等）のライフサイクルを抽象化するクライアント契約。
 */
export interface ByosAuthClient {
  readonly method: AuthMethod
  loadSession(config?: ByosConfig): OAuthToken | null
  clearSession(config?: ByosConfig): void
  completeRedirectCallback(config: ByosConfig): Promise<OAuthToken | null>
  startLogin(
    config: ByosConfig,
    options?: { workspaceId?: string },
  ): Promise<OAuthToken | void>
  resolveValidToken(
    config: ByosConfig,
    current: OAuthToken | null,
  ): Promise<{
    token: string | null
    updatedSession: OAuthToken | null
    cleared: boolean
  }>
}

const gitlabPkceAuthClient: ByosAuthClient = {
  method: 'oauth_pkce',
  loadSession: (config) => getStoredAuthToken(config),
  clearSession: (config) => clearAuthToken(config),
  completeRedirectCallback: handlePkceCallback,
  startLogin: startPkceLogin,
  async resolveValidToken(config, current) {
    if (!current) {
      return { token: null, updatedSession: null, cleared: false }
    }
    if (!isTokenExpired(current)) {
      return {
        token: current.access_token,
        updatedSession: current,
        cleared: false,
      }
    }

    // リフレッシュ実行前に localStorage から最新トークンを再読込し、更新済みなら再利用する
    const latestBeforeRefresh = getStoredAuthToken(config)
    if (latestBeforeRefresh && !isTokenExpired(latestBeforeRefresh)) {
      return {
        token: latestBeforeRefresh.access_token,
        updatedSession: latestBeforeRefresh,
        cleared: false,
      }
    }

    const targetToken = latestBeforeRefresh ?? current

    try {
      const refreshed = await refreshAccessToken(config, targetToken)
      return {
        token: refreshed.access_token,
        updatedSession: refreshed,
        cleared: false,
      }
    } catch (error) {
      // 失敗後も別タブ等による更新を確認し、未更新かつ明確な認可失効時のみ破棄する
      const latestAfterFailure = getStoredAuthToken(config)
      if (latestAfterFailure && !isTokenExpired(latestAfterFailure)) {
        return {
          token: latestAfterFailure.access_token,
          updatedSession: latestAfterFailure,
          cleared: false,
        }
      }

      const tokenChangedInStorage =
        latestAfterFailure !== null &&
        !isSameAuthToken(latestAfterFailure, targetToken)

      if (!tokenChangedInStorage && isAuthRevocationError(error, targetToken)) {
        clearAuthToken(config)
        return { token: null, updatedSession: null, cleared: true }
      }

      return {
        token: null,
        updatedSession: latestAfterFailure ?? current,
        cleared: false,
      }
    }
  },
}

const s3SigV4AuthClient: ByosAuthClient = {
  method: 'sigv4',
  loadSession(config) {
    const resolved = config
      ? resolveReusableS3Credentials(config)
      : loadByosConfig()
    if (!hasS3Credentials(resolved)) {
      return null
    }
    return {
      access_token: 's3-sigv4',
      token_type: 'SigV4',
      expires_at: Number.MAX_SAFE_INTEGER,
    }
  },
  clearSession(config) {
    if (config) {
      clearReusableS3Credentials(config)
      return
    }
    const legacyConfig = loadByosConfig()
    clearReusableS3Credentials(legacyConfig)
    saveByosConfig({
      ...legacyConfig,
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
    })
  },
  async completeRedirectCallback() {
    return null
  },
  async startLogin() {
    throw createLocalizedError({
      en: 'S3-compatible providers require an access key configured in Storage settings',
      ja: 'S3 互換プロバイダは設定画面からアクセスキーを入力して利用します',
    })
  },
  async resolveValidToken(config, current) {
    if (!hasS3Credentials(config)) {
      return {
        token: null,
        updatedSession: null,
        cleared: current !== null,
      }
    }
    const tokenObj: OAuthToken = current ?? {
      access_token: 's3-sigv4',
      token_type: 'SigV4',
      expires_at: Number.MAX_SAFE_INTEGER,
    }
    return {
      token: tokenObj.access_token,
      updatedSession: tokenObj,
      cleared: false,
    }
  },
}

/**
 * プロバイダ種別に応じた認証クライアントを取得する。
 */
export function createAuthClient(
  provider: RemoteProviderType = 'gitlab',
): ByosAuthClient {
  switch (provider) {
    case 's3':
      return s3SigV4AuthClient
    case 'gitlab':
    default:
      return gitlabPkceAuthClient
  }
}
