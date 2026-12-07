import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAuthClient } from './authClient'
import { getDefaultByosConfig, type ByosConfig } from './config'
import type { OAuthToken } from './oauthPkce'
import { RemoteApiError } from './remoteStorage'

const mockClearAuthToken = vi.fn()
const mockGetStoredAuthToken = vi.fn<() => OAuthToken | null>()
const mockRefreshAccessToken = vi.fn()
const mockIsTokenExpired = vi.fn()

vi.mock('./oauthPkce', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./oauthPkce')>()
  return {
    ...actual,
    clearAuthToken: (...args: unknown[]) => mockClearAuthToken(...args),
    getStoredAuthToken: () => mockGetStoredAuthToken(),
    refreshAccessToken: (...args: unknown[]) => mockRefreshAccessToken(...args),
    isTokenExpired: (...args: unknown[]) => mockIsTokenExpired(...args),
  }
})

function createConfig(overrides: Partial<ByosConfig> = {}): ByosConfig {
  return {
    ...getDefaultByosConfig(),
    ...overrides,
  }
}

describe('createAuthClient', () => {
  it('プロバイダ種別に応じた認証方式の ByosAuthClient を返す', () => {
    expect(createAuthClient().method).toBe('oauth_pkce')
    expect(createAuthClient('gitlab').method).toBe('oauth_pkce')
    expect(createAuthClient('s3').method).toBe('sigv4')
  })
})

describe('gitlabPkceAuthClient.resolveValidToken', () => {
  const client = createAuthClient('gitlab')
  const config = createConfig({ provider: 'gitlab' })

  beforeEach(() => {
    mockClearAuthToken.mockReset()
    mockGetStoredAuthToken.mockReset()
    mockGetStoredAuthToken.mockReturnValue(null)
    mockRefreshAccessToken.mockReset()
    mockIsTokenExpired.mockReset()
  })

  it('未ログイン（current === null）の場合は token: null, cleared: false を返す', async () => {
    const result = await client.resolveValidToken(config, null)
    expect(result).toEqual({
      token: null,
      updatedSession: null,
      cleared: false,
    })
    expect(mockIsTokenExpired).not.toHaveBeenCalled()
    expect(mockRefreshAccessToken).not.toHaveBeenCalled()
  })

  it('有効期限内の場合は現在のトークンをそのまま返す', async () => {
    const current: OAuthToken = {
      access_token: 'valid-token',
      refresh_token: 'refresh-1',
      token_type: 'Bearer',
      expires_at: Date.now() + 60_000,
    }
    mockIsTokenExpired.mockReturnValue(false)

    const result = await client.resolveValidToken(config, current)
    expect(result).toEqual({
      token: 'valid-token',
      updatedSession: current,
      cleared: false,
    })
    expect(mockRefreshAccessToken).not.toHaveBeenCalled()
  })

  it('期限切れかつリフレッシュ成功時は新しいトークンを返す', async () => {
    const current: OAuthToken = {
      access_token: 'expired-token',
      refresh_token: 'refresh-1',
      token_type: 'Bearer',
      expires_at: Date.now() - 10_000,
    }
    const refreshed: OAuthToken = {
      access_token: 'new-token',
      refresh_token: 'refresh-2',
      token_type: 'Bearer',
      expires_at: Date.now() + 60_000,
    }
    mockIsTokenExpired.mockReturnValue(true)
    mockRefreshAccessToken.mockResolvedValue(refreshed)

    const result = await client.resolveValidToken(config, current)
    expect(mockRefreshAccessToken).toHaveBeenCalledWith(config, current)
    expect(result).toEqual({
      token: 'new-token',
      updatedSession: refreshed,
      cleared: false,
    })
    expect(mockClearAuthToken).not.toHaveBeenCalled()
  })

  it('期限切れかつ localStorage に別タブ等で更新済みの有効なトークンがある場合はリフレッシュせず再利用する', async () => {
    const current: OAuthToken = {
      access_token: 'expired-token',
      refresh_token: 'refresh-1',
      token_type: 'Bearer',
      expires_at: Date.now() - 10_000,
    }
    const storedValid: OAuthToken = {
      access_token: 'tab-refreshed-token',
      refresh_token: 'refresh-2',
      token_type: 'Bearer',
      expires_at: Date.now() + 60_000,
    }
    mockGetStoredAuthToken.mockReturnValue(storedValid)
    mockIsTokenExpired.mockImplementation(
      (token: OAuthToken) => token.access_token === 'expired-token',
    )

    const result = await client.resolveValidToken(config, current)
    expect(mockRefreshAccessToken).not.toHaveBeenCalled()
    expect(mockClearAuthToken).not.toHaveBeenCalled()
    expect(result).toEqual({
      token: 'tab-refreshed-token',
      updatedSession: storedValid,
      cleared: false,
    })
  })

  it('明確な認可失効（400/401）かつ未更新時はセッションをクリアし cleared: true を返す', async () => {
    const current: OAuthToken = {
      access_token: 'expired-token',
      refresh_token: 'refresh-1',
      token_type: 'Bearer',
      expires_at: Date.now() - 10_000,
    }
    mockGetStoredAuthToken.mockReturnValue(current)
    mockIsTokenExpired.mockReturnValue(true)
    mockRefreshAccessToken.mockRejectedValue(
      new RemoteApiError(
        'OAuth トークン取得に失敗しました',
        400,
        'invalid_grant',
      ),
    )

    const result = await client.resolveValidToken(config, current)
    expect(mockClearAuthToken).toHaveBeenCalledTimes(1)
    expect(result).toEqual({
      token: null,
      updatedSession: null,
      cleared: true,
    })
  })

  it('401 認可失効時も失敗後に localStorage が有効なトークンへ更新済みなら破棄せず再利用する', async () => {
    const current: OAuthToken = {
      access_token: 'expired-token',
      refresh_token: 'refresh-1',
      token_type: 'Bearer',
      expires_at: Date.now() - 10_000,
    }
    const storedAfterRace: OAuthToken = {
      access_token: 'other-tab-token',
      refresh_token: 'refresh-2',
      token_type: 'Bearer',
      expires_at: Date.now() + 60_000,
    }
    mockGetStoredAuthToken
      .mockReturnValueOnce(current)
      .mockReturnValueOnce(storedAfterRace)
    mockIsTokenExpired.mockImplementation(
      (token: OAuthToken) => token.access_token === 'expired-token',
    )
    mockRefreshAccessToken.mockRejectedValue(
      new RemoteApiError(
        'OAuth トークン取得に失敗しました',
        401,
        'unauthorized',
      ),
    )

    const result = await client.resolveValidToken(config, current)
    expect(mockClearAuthToken).not.toHaveBeenCalled()
    expect(result).toEqual({
      token: 'other-tab-token',
      updatedSession: storedAfterRace,
      cleared: false,
    })
  })

  it('一時的な通信エラーや 5xx エラーではセッションを破棄せずトークンを保持する', async () => {
    const current: OAuthToken = {
      access_token: 'expired-token',
      refresh_token: 'refresh-1',
      token_type: 'Bearer',
      expires_at: Date.now() - 10_000,
    }
    mockGetStoredAuthToken.mockReturnValue(current)
    mockIsTokenExpired.mockReturnValue(true)
    mockRefreshAccessToken.mockRejectedValue(new TypeError('Failed to fetch'))

    const networkResult = await client.resolveValidToken(config, current)
    expect(mockClearAuthToken).not.toHaveBeenCalled()
    expect(networkResult).toEqual({
      token: null,
      updatedSession: current,
      cleared: false,
    })

    mockRefreshAccessToken.mockRejectedValue(
      new RemoteApiError(
        'OAuth トークン取得に失敗しました',
        503,
        'Service Unavailable',
      ),
    )

    const serverErrorResult = await client.resolveValidToken(config, current)
    expect(mockClearAuthToken).not.toHaveBeenCalled()
    expect(serverErrorResult).toEqual({
      token: null,
      updatedSession: current,
      cleared: false,
    })
  })
})

describe('s3SigV4AuthClient.resolveValidToken', () => {
  const client = createAuthClient('s3')

  it('S3 認証情報が未設定の場合は null を返し、既存セッションがあれば cleared: true になる', async () => {
    const config = createConfig({
      provider: 's3',
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
    })
    expect(await client.resolveValidToken(config, null)).toEqual({
      token: null,
      updatedSession: null,
      cleared: false,
    })

    const dummySession: OAuthToken = {
      access_token: 's3-sigv4',
      token_type: 'SigV4',
      expires_at: Number.MAX_SAFE_INTEGER,
    }
    expect(await client.resolveValidToken(config, dummySession)).toEqual({
      token: null,
      updatedSession: null,
      cleared: true,
    })
  })

  it('S3 認証情報が設定されている場合は有効なセッションを返す', async () => {
    const config = createConfig({
      provider: 's3',
      s3AccessKeyId: 'AKIAEXAMPLE',
      s3SecretAccessKey: 'secret',
    })
    const result = await client.resolveValidToken(config, null)
    expect(result.token).toBe('s3-sigv4')
    expect(result.cleared).toBe(false)
    expect(result.updatedSession?.token_type).toBe('SigV4')
  })
})
