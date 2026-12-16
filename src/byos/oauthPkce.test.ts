import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig } from './config'
import {
  clearAuthToken,
  getStoredAuthToken,
  handlePkceCallback,
  saveAuthToken,
  startPkceLogin,
} from './oauthPkce'

describe('oauthPkce URL scheme validation', () => {
  const assignMock = vi.fn()

  beforeEach(() => {
    assignMock.mockReset()
    const sessionStore = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => sessionStore.get(key) ?? null,
      setItem: (key: string, value: string) => {
        sessionStore.set(key, value)
      },
      removeItem: (key: string) => {
        sessionStore.delete(key)
      },
      clear: () => {
        sessionStore.clear()
      },
    })
    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        assign: assignMock,
      },
    })
  })

  it('javascript: や平文 http:// (非 localhost) ではリダイレクト前に拒否する', async () => {
    const base = {
      ...getDefaultByosConfig(),
      clientId: 'client-123',
    }

    await expect(
      startPkceLogin({ ...base, gitlabUrl: 'javascript:alert(1)' }),
    ).rejects.toThrow()
    await expect(
      startPkceLogin({ ...base, gitlabUrl: 'http://gitlab.example.com' }),
    ).rejects.toThrow()
    await expect(
      startPkceLogin({ ...base, gitlabUrl: 'http://192.168.1.50' }),
    ).rejects.toThrow()
    expect(assignMock).not.toHaveBeenCalled()
  })

  it('https: および localhost の http: では認可 URL へ遷移する', async () => {
    const base = {
      ...getDefaultByosConfig(),
      clientId: 'client-123',
    }

    await startPkceLogin({ ...base, gitlabUrl: 'https://gitlab.example.com/' })
    expect(assignMock).toHaveBeenCalledTimes(1)
    expect(assignMock.mock.calls[0]?.[0]).toMatch(
      /^https:\/\/gitlab\.example\.com\/oauth\/authorize\?/,
    )

    await startPkceLogin({ ...base, gitlabUrl: 'http://localhost:8080' })
    expect(assignMock).toHaveBeenCalledTimes(2)
    expect(assignMock.mock.calls[1]?.[0]).toMatch(
      /^http:\/\/localhost:8080\/oauth\/authorize\?/,
    )
  })

  it('PKCE コールバックで state 不一致・トークン交換失敗時はエラーとなり既存のローカル設定・トークンを上書きしない', async () => {
    const localMap = new Map<string, string>([
      [
        'fragmenta_byos_oauth_token_v1',
        JSON.stringify({ access_token: 'keep-old' }),
      ],
      ['fragmenta_workspaces_v1', JSON.stringify([{ id: 'ws-keep' }])],
    ])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => localMap.get(key) ?? null,
      setItem: (key: string, value: string) => {
        localMap.set(key, value)
      },
      removeItem: (key: string) => {
        localMap.delete(key)
      },
    })
    sessionStorage.setItem(
      'fragmenta_byos_pkce_pending_v1',
      JSON.stringify({
        state: 'expected-state',
        codeVerifier: 'verifier-1',
        redirectUri: 'https://app.example.com/',
      }),
    )

    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        search: '?code=auth-code-1&state=wrong-state',
        hash: '',
        assign: assignMock,
      },
      history: {
        replaceState: vi.fn(),
      },
    })

    const config = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      gitlabUrl: 'https://gitlab.example.com',
      clientId: 'client-123',
    }

    await expect(handlePkceCallback(config)).rejects.toThrow(
      /OAuth state mismatch/,
    )
    expect(localMap.get('fragmenta_byos_oauth_token_v1')).toBe(
      JSON.stringify({ access_token: 'keep-old' }),
    )
    expect(localMap.get('fragmenta_workspaces_v1')).toBe(
      JSON.stringify([{ id: 'ws-keep' }]),
    )

    // state 一致でもトークン交換 HTTP 失敗時は既存データを保持する
    sessionStorage.setItem(
      'fragmenta_byos_pkce_pending_v1',
      JSON.stringify({
        state: 'expected-state',
        codeVerifier: 'verifier-1',
        redirectUri: 'https://app.example.com/',
      }),
    )
    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        search: '?code=auth-code-1&state=expected-state',
        hash: '',
        assign: assignMock,
      },
      history: {
        replaceState: vi.fn(),
      },
    })
    const failingFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('invalid_grant', { status: 400 }))

    await expect(handlePkceCallback(config, failingFetch)).rejects.toThrow(
      /Failed to obtain OAuth token/,
    )
    expect(localMap.get('fragmenta_byos_oauth_token_v1')).toBe(
      JSON.stringify({ access_token: 'keep-old' }),
    )
  })

  it('同一 GitLab URL・Client ID のワークスペース間でトークンを再利用し、異なる接続先は分離する', () => {
    const localMap = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k),
    })
    vi.stubGlobal('sessionStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })

    const ws1Config = {
      gitlabUrl: 'https://gitlab.example.com',
      clientId: 'client-shared',
    }
    const ws2SameAuthConfig = {
      gitlabUrl: 'https://gitlab.example.com/',
      clientId: 'client-shared',
    }
    const ws3OtherClientConfig = {
      gitlabUrl: 'https://gitlab.example.com',
      clientId: 'client-other',
    }

    saveAuthToken(
      {
        access_token: 'token-shared',
        token_type: 'Bearer',
        expires_at: null,
      },
      ws1Config,
    )

    expect(getStoredAuthToken(ws2SameAuthConfig)?.access_token).toBe(
      'token-shared',
    )
    expect(getStoredAuthToken(ws3OtherClientConfig)).toBeNull()

    clearAuthToken(ws1Config)
    expect(getStoredAuthToken(ws2SameAuthConfig)).toBeNull()
  })
})
