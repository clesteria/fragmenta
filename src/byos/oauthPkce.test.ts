import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig } from './config'
import {
  TAURI_OAUTH_CALLBACK_PATH,
  TAURI_OAUTH_LOOPBACK_PORT,
  TAURI_OAUTH_REDIRECT_URI,
  cancelTauriPkceLogin,
  clearAuthToken,
  getPendingPkceWorkspaceId,
  getRedirectUri,
  getStoredAuthToken,
  handlePkceCallback,
  isTokenExpired,
  refreshAccessToken,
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

  it('Web Storage の読み書き・削除失敗時は方針どおり fail-fast または no-op / フォールバックする', async () => {
    const quotaError = () => {
      throw new Error('QuotaExceededError')
    }
    vi.stubGlobal('localStorage', {
      getItem: quotaError,
      setItem: quotaError,
      removeItem: quotaError,
    })
    vi.stubGlobal('sessionStorage', {
      getItem: quotaError,
      setItem: quotaError,
      removeItem: quotaError,
    })

    const config = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      gitlabUrl: 'https://gitlab.example.com',
      clientId: 'client-123',
    }
    const token = {
      access_token: 'tok-1',
      token_type: 'Bearer',
      expires_at: null,
    }

    // saveAuthToken（通常・スコープ付き）は fail-fast でローカライズ済みエラーを投げる
    expect(() => saveAuthToken(token)).toThrow(
      /Failed to save authentication data|ブラウザストレージへの認証情報の保存に失敗/,
    )
    expect(() => saveAuthToken(token, config)).toThrow(
      /Failed to save authentication data|ブラウザストレージへの認証情報の保存に失敗/,
    )

    // clearAuthToken（通常・スコープ付き）は例外を投げず no-op とする
    expect(() => clearAuthToken()).not.toThrow()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) =>
        key === 'fragmenta_byos_oauth_tokens_v1'
          ? JSON.stringify({
              'gitlab:https://gitlab.example.com:client-123': token,
            })
          : null,
      setItem: quotaError,
      removeItem: quotaError,
    })
    expect(() => clearAuthToken(config)).not.toThrow()

    // startPkceLogin は sessionStorage.setItem 失敗時にリダイレクトせずエラーを投げる
    await expect(startPkceLogin(config)).rejects.toThrow(
      /Failed to save authentication session|ブラウザストレージへの認証セッションの保存に失敗/,
    )
    expect(assignMock).not.toHaveBeenCalled()

    // handlePkceCallback は sessionStorage 読み取り失敗・破損 JSON をセッション未検出エラーへ倒す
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
    await expect(handlePkceCallback(config)).rejects.toThrow(
      /PKCE authentication session not found|PKCE 認証セッションが見つかりません/,
    )

    vi.stubGlobal('sessionStorage', {
      getItem: () => '{broken-json',
      setItem: quotaError,
      removeItem: quotaError,
    })
    await expect(handlePkceCallback(config)).rejects.toThrow(
      /PKCE authentication session not found|PKCE 認証セッションが見つかりません/,
    )
  })

  it('startPkceLogin は clientId 未設定を拒否し、workspaceId を保存・取得できる', async () => {
    const base = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      gitlabUrl: 'https://gitlab.example.com',
      clientId: '',
    }

    await expect(startPkceLogin(base)).rejects.toThrow(
      /OAuth Client ID is not configured|OAuth Client ID が設定されていません/,
    )
    expect(getPendingPkceWorkspaceId()).toBeNull()

    await startPkceLogin(
      { ...base, clientId: 'client-123' },
      { workspaceId: 'ws-origin' },
    )
    expect(getPendingPkceWorkspaceId()).toBe('ws-origin')

    sessionStorage.setItem(
      'fragmenta_byos_pkce_pending_v1',
      JSON.stringify({ workspaceId: 123 }),
    )
    expect(getPendingPkceWorkspaceId()).toBeNull()

    sessionStorage.setItem('fragmenta_byos_pkce_pending_v1', '{broken')
    expect(getPendingPkceWorkspaceId()).toBeNull()
  })

  it('VITE_TAURI=true のときは PKCE pending sessionStorage を参照・削除しない', () => {
    sessionStorage.setItem(
      'fragmenta_byos_pkce_pending_v1',
      JSON.stringify({ workspaceId: 'ws-origin' }),
    )
    vi.stubEnv('VITE_TAURI', 'true')
    try {
      expect(getPendingPkceWorkspaceId()).toBeNull()
      clearAuthToken()
      expect(
        sessionStorage.getItem('fragmenta_byos_pkce_pending_v1'),
      ).not.toBeNull()
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('isTokenExpired は null・有効期限内・バッファ内・期限切れを判定する', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
    try {
      const now = Date.now()
      expect(
        isTokenExpired({
          access_token: 'tok',
          token_type: 'Bearer',
          expires_at: null,
        }),
      ).toBe(false)
      expect(
        isTokenExpired({
          access_token: 'tok',
          token_type: 'Bearer',
          expires_at: now + 120_000,
        }),
      ).toBe(false)
      expect(
        isTokenExpired({
          access_token: 'tok',
          token_type: 'Bearer',
          expires_at: now + 30_000,
        }),
      ).toBe(true)
      expect(
        isTokenExpired({
          access_token: 'tok',
          token_type: 'Bearer',
          expires_at: now - 1_000,
        }),
      ).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('handlePkceCallback の通常外応答・error 応答・成功時および refreshAccessToken の異常系/正常系を検証する', async () => {
    const localMap = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k),
    })

    const replaceStateMock = vi.fn()
    const config = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      gitlabUrl: 'https://gitlab.example.com',
      clientId: 'client-123',
    }

    // コールバックでない URL は null を返す
    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        search: '',
        hash: '',
        assign: assignMock,
      },
      history: { replaceState: replaceStateMock },
    })
    await expect(handlePkceCallback(config)).resolves.toBeNull()

    // error + error_description 応答
    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        search: '?error=access_denied&error_description=User%20denied',
        hash: '',
        assign: assignMock,
      },
      history: { replaceState: replaceStateMock },
    })
    await expect(handlePkceCallback(config)).rejects.toThrow(/User denied/)
    expect(replaceStateMock).toHaveBeenCalledTimes(1)

    // error のみ応答（description なし）
    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        search: '?error=server_error',
        hash: '',
        assign: assignMock,
      },
      history: { replaceState: replaceStateMock },
    })
    await expect(handlePkceCallback(config)).rejects.toThrow(/server_error/)

    // 正常なトークン交換
    sessionStorage.setItem(
      'fragmenta_byos_pkce_pending_v1',
      JSON.stringify({
        state: 'ok-state',
        codeVerifier: 'verifier-ok',
        redirectUri: 'https://app.example.com/',
      }),
    )
    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        search: '?code=auth-ok&state=ok-state',
        hash: '#done',
        assign: assignMock,
      },
      history: { replaceState: replaceStateMock },
    })
    const okFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'new-access',
            refresh_token: 'new-refresh',
            token_type: 'Bearer',
            expires_in: 3600,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'refreshed-access',
            refresh_token: 'refreshed-refresh',
            token_type: 'Bearer',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const token = await handlePkceCallback(config, okFetch)
    expect(token?.access_token).toBe('new-access')
    expect(token?.expires_at).not.toBeNull()
    expect(getStoredAuthToken(config)?.access_token).toBe('new-access')

    // refresh_token 欠落時はエラー
    await expect(
      refreshAccessToken(config, {
        access_token: 'no-refresh',
        token_type: 'Bearer',
        expires_at: null,
      }),
    ).rejects.toThrow(
      /Refresh token not found|リフレッシュトークンが存在しません/,
    )

    // refresh_token ありの正常更新（expires_in なし）
    const refreshed = await refreshAccessToken(config, token!, okFetch)
    expect(refreshed.access_token).toBe('refreshed-access')
    expect(refreshed.expires_at).toBeNull()

    // 非スコープ保存と不正 JSON / 配列マップのフォールバック
    saveAuthToken({
      access_token: 'unscoped-tok',
      token_type: 'Bearer',
      expires_at: null,
    })
    expect(getStoredAuthToken()?.access_token).toBe('unscoped-tok')

    localMap.set('fragmenta_byos_oauth_tokens_v1', '[]')
    expect(getStoredAuthToken(config)).toBeNull()
    localMap.set('fragmenta_byos_oauth_token_v1', '{broken')
    expect(getStoredAuthToken()).toBeNull()
  })
})

describe('oauthPkce Tauri loopback flow', () => {
  const localMap = new Map<string, string>()

  beforeEach(() => {
    vi.stubEnv('VITE_TAURI', 'true')
    localMap.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => localMap.get(key) ?? null,
      setItem: (key: string, value: string) => {
        localMap.set(key, value)
      },
      removeItem: (key: string) => {
        localMap.delete(key)
      },
      clear: () => {
        localMap.clear()
      },
    })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('Tauri 実行時は固定ポートの redirect_uri を使い、ループバック結果をトークン交換・更新できる', async () => {
    const invokeMock = vi.fn(
      async (cmd: string, args?: Record<string, unknown>) => {
        if (cmd === 'oauth_start_loopback_login') {
          const authUrl = new URL(String(args?.authorizeUrl))
          expect(args?.port).toBe(TAURI_OAUTH_LOOPBACK_PORT)
          expect(args?.expectedPath).toBe(TAURI_OAUTH_CALLBACK_PATH)
          expect(authUrl.searchParams.get('redirect_uri')).toBe(
            TAURI_OAUTH_REDIRECT_URI,
          )
          return {
            code: 'tauri-code-1',
            state: authUrl.searchParams.get('state'),
            error: null,
            errorDescription: null,
          }
        }
        return undefined
      },
    )
    vi.stubGlobal('window', {
      location: {
        origin: 'http://tauri.localhost',
        pathname: '/',
        search: '',
        hash: '',
        assign: vi.fn(),
      },
      history: {
        replaceState: vi.fn(),
      },
      __TAURI_INTERNALS__: {
        invoke: invokeMock,
      },
    })

    const config = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 'gitlab' as const,
      gitlabUrl: 'https://gitlab.example.com',
      clientId: 'cid-tauri',
    }

    expect(getRedirectUri()).toBe(TAURI_OAUTH_REDIRECT_URI)

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'tauri-access',
            refresh_token: 'tauri-refresh',
            token_type: 'Bearer',
            expires_in: 3600,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'tauri-access-2',
            refresh_token: 'tauri-refresh-2',
            token_type: 'Bearer',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const token = await startPkceLogin(config, undefined, fetchMock)
    expect(token?.access_token).toBe('tauri-access')
    expect(getStoredAuthToken(config)?.access_token).toBe('tauri-access')

    const tokenReqBody = new URLSearchParams(
      String(fetchMock.mock.calls[0]?.[1]?.body ?? ''),
    )
    expect(tokenReqBody.get('redirect_uri')).toBe(TAURI_OAUTH_REDIRECT_URI)

    const refreshed = await refreshAccessToken(config, token!, fetchMock)
    expect(refreshed.access_token).toBe('tauri-access-2')
    const refreshReqBody = new URLSearchParams(
      String(fetchMock.mock.calls[1]?.[1]?.body ?? ''),
    )
    expect(refreshReqBody.get('redirect_uri')).toBe(TAURI_OAUTH_REDIRECT_URI)

    await expect(handlePkceCallback(config, fetchMock)).resolves.toBeNull()

    await cancelTauriPkceLogin()
    expect(invokeMock).toHaveBeenCalledWith('oauth_cancel_loopback', undefined)
  })

  it('Tauri 実行時の state 不一致・キャンセル・タイムアウトを拒否する', async () => {
    const config = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 'gitlab' as const,
      gitlabUrl: 'https://gitlab.example.com',
      clientId: 'cid-tauri',
    }
    const fetchMock = vi.fn<typeof fetch>()

    vi.stubGlobal('window', {
      location: { origin: 'http://tauri.localhost', pathname: '/' },
      __TAURI_INTERNALS__: {
        invoke: vi.fn().mockResolvedValueOnce({
          code: 'code-1',
          state: 'wrong-state',
        }),
      },
    })
    await expect(startPkceLogin(config, undefined, fetchMock)).rejects.toThrow(
      /state mismatch|state が一致しません/,
    )
    expect(fetchMock).not.toHaveBeenCalled()

    vi.stubGlobal('window', {
      location: { origin: 'http://tauri.localhost', pathname: '/' },
      __TAURI_INTERNALS__: {
        invoke: vi.fn().mockRejectedValueOnce('OAUTH_CANCELLED'),
      },
    })
    await expect(startPkceLogin(config, undefined, fetchMock)).rejects.toThrow(
      /cancelled|キャンセル/,
    )

    vi.stubGlobal('window', {
      location: { origin: 'http://tauri.localhost', pathname: '/' },
      __TAURI_INTERNALS__: {
        invoke: vi.fn().mockRejectedValueOnce('OAUTH_TIMEOUT'),
      },
    })
    await expect(startPkceLogin(config, undefined, fetchMock)).rejects.toThrow(
      /timed out|タイムアウト/,
    )
  })
})
