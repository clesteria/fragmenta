import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAuthClient } from './authClient'
import { getDefaultByosConfig, type ByosConfig } from './config'
import type { OAuthToken } from './oauthPkce'

const mockClearAuthToken = vi.fn()
const mockRefreshAccessToken = vi.fn()
const mockIsTokenExpired = vi.fn()

vi.mock('./oauthPkce', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./oauthPkce')>()
  return {
    ...actual,
    clearAuthToken: (...args: unknown[]) => mockClearAuthToken(...args),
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
    expect(createAuthClient('webdav').method).toBe('webdav')
  })
})

describe('gitlabPkceAuthClient.resolveValidToken', () => {
  const client = createAuthClient('gitlab')
  const config = createConfig({ provider: 'gitlab' })

  beforeEach(() => {
    mockClearAuthToken.mockReset()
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

  it('期限切れかつリフレッシュ失敗時はセッションをクリアし cleared: true を返す', async () => {
    const current: OAuthToken = {
      access_token: 'expired-token',
      refresh_token: 'refresh-1',
      token_type: 'Bearer',
      expires_at: Date.now() - 10_000,
    }
    mockIsTokenExpired.mockReturnValue(true)
    mockRefreshAccessToken.mockRejectedValue(new Error('invalid_grant'))

    const result = await client.resolveValidToken(config, current)
    expect(mockClearAuthToken).toHaveBeenCalledTimes(1)
    expect(result).toEqual({
      token: null,
      updatedSession: null,
      cleared: true,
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

describe('webdavAuthClient.resolveValidToken', () => {
  const client = createAuthClient('webdav')

  it('WebDAV 認証情報が未設定の場合は null を返し、既存セッションがあれば cleared: true になる', async () => {
    const config = createConfig({
      provider: 'webdav',
      webdavAuthType: 'basic',
      webdavUsername: '',
      webdavPassword: '',
    })
    expect(await client.resolveValidToken(config, null)).toEqual({
      token: null,
      updatedSession: null,
      cleared: false,
    })

    const dummySession: OAuthToken = {
      access_token: 'webdav-credentials',
      token_type: 'WebDAV',
      expires_at: Number.MAX_SAFE_INTEGER,
    }
    expect(await client.resolveValidToken(config, dummySession)).toEqual({
      token: null,
      updatedSession: null,
      cleared: true,
    })
  })

  it('WebDAV 認証情報が設定されている場合は有効なセッションを返す', async () => {
    const config = createConfig({
      provider: 'webdav',
      webdavAuthType: 'bearer',
      webdavToken: 'bearer-secret',
    })
    const result = await client.resolveValidToken(config, null)
    expect(result.token).toBe('webdav-credentials')
    expect(result.cleared).toBe(false)
    expect(result.updatedSession?.token_type).toBe('WebDAV')
  })
})
