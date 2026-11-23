import type { AuthMethod, ByosConfig, RemoteProviderType } from './config'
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
 * 認証方式（OAuth PKCE / PAT 等）のライフサイクルを抽象化するクライアント契約。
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

/**
 * プロバイダ種別に応じた認証クライアントを取得する。
 */
export function createAuthClient(
  provider: RemoteProviderType = 'gitlab',
): ByosAuthClient {
  switch (provider) {
    case 'gitlab':
    default:
      return gitlabPkceAuthClient
  }
}
