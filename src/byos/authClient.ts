import {
  hasS3Credentials,
  hasWebDavCredentials,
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

/**
 * 認証方式（OAuth PKCE / PAT / SigV4 等）のライフサイクルを抽象化するクライアント契約。
 */
export interface ByosAuthClient {
  readonly method: AuthMethod
  loadSession(): OAuthToken | null
  clearSession(): void
  completeRedirectCallback(config: ByosConfig): Promise<OAuthToken | null>
  startLogin(config: ByosConfig): Promise<void>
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
  loadSession: getStoredAuthToken,
  clearSession: clearAuthToken,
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
    try {
      const refreshed = await refreshAccessToken(config, current)
      return {
        token: refreshed.access_token,
        updatedSession: refreshed,
        cleared: false,
      }
    } catch {
      clearAuthToken()
      return { token: null, updatedSession: null, cleared: true }
    }
  },
}

const s3SigV4AuthClient: ByosAuthClient = {
  method: 'sigv4',
  loadSession() {
    const config = loadByosConfig()
    if (!hasS3Credentials(config)) {
      return null
    }
    return {
      access_token: 's3-sigv4',
      token_type: 'SigV4',
      expires_at: Number.MAX_SAFE_INTEGER,
    }
  },
  clearSession() {
    const config = loadByosConfig()
    saveByosConfig({
      ...config,
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
    })
  },
  async completeRedirectCallback() {
    return null
  },
  async startLogin() {
    throw new Error(
      'S3 互換プロバイダは設定画面からアクセスキーを入力して利用します',
    )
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

const webdavAuthClient: ByosAuthClient = {
  method: 'webdav',
  loadSession() {
    const config = loadByosConfig()
    if (!hasWebDavCredentials(config)) {
      return null
    }
    return {
      access_token: 'webdav-credentials',
      token_type: 'WebDAV',
      expires_at: Number.MAX_SAFE_INTEGER,
    }
  },
  clearSession() {
    const config = loadByosConfig()
    saveByosConfig({
      ...config,
      webdavPassword: '',
      webdavToken: '',
    })
  },
  async completeRedirectCallback() {
    return null
  },
  async startLogin() {
    throw new Error(
      'WebDAV プロバイダは設定画面から認証情報を入力して利用します',
    )
  },
  async resolveValidToken(config, current) {
    if (!hasWebDavCredentials(config)) {
      return {
        token: null,
        updatedSession: null,
        cleared: current !== null,
      }
    }
    const tokenObj: OAuthToken = current ?? {
      access_token: 'webdav-credentials',
      token_type: 'WebDAV',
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
    case 'webdav':
      return webdavAuthClient
    case 'gitlab':
    default:
      return gitlabPkceAuthClient
  }
}
