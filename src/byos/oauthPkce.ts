import { createLocalizedError } from '../domain'
import { kvStore } from '../storage/kvStore'
import { invokeTauri } from '../storage/runtime'
import { validateByosUrl, type ByosConfig } from './config'
import { getByosFetch } from './httpTransport'
import { buildRemoteApiError, sanitizeErrorTextFragment } from './remoteStorage'

export interface OAuthToken {
  access_token: string
  refresh_token?: string
  token_type: string
  expires_at: number | null
}

interface PendingPkceState {
  codeVerifier: string
  state: string
  redirectUri: string
  workspaceId?: string
  scopeKey?: string
}

const TOKEN_STORAGE_KEY = 'fragmenta_byos_oauth_token_v1'
const TOKEN_MAP_STORAGE_KEY = 'fragmenta_byos_oauth_tokens_v1'
const PKCE_PENDING_KEY = 'fragmenta_byos_pkce_pending_v1'

export const TAURI_OAUTH_LOOPBACK_PORT = 49371
export const TAURI_OAUTH_CALLBACK_PATH = '/callback'
export const TAURI_OAUTH_REDIRECT_URI = `http://127.0.0.1:${TAURI_OAUTH_LOOPBACK_PORT}${TAURI_OAUTH_CALLBACK_PATH}`

export interface OAuthCallbackPayload {
  code?: string | null
  state?: string | null
  error?: string | null
  errorDescription?: string | null
}

export type GitLabAuthScopeConfig = Pick<ByosConfig, 'gitlabUrl' | 'clientId'>

/**
 * GitLab 接続先 URL と Client ID から OAuth トークン共有スコープキーを生成する。
 */
function getGitLabAuthScopeKey(config?: GitLabAuthScopeConfig): string | null {
  if (!config) return null
  const url = config.gitlabUrl.trim().replace(/\/+$/, '')
  const clientId = config.clientId.trim()
  if (!url || !clientId) return null
  return `gitlab:${url}:${clientId}`
}

function readTokenMap(): Record<string, OAuthToken> {
  try {
    const raw = kvStore.getItem(TOKEN_MAP_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    return parsed as Record<string, OAuthToken>
  } catch {
    return {}
  }
}

function createStorageWriteError(): Error {
  return createLocalizedError({
    en: 'Failed to save authentication data to browser storage. Check storage limits or privacy settings.',
    ja: 'ブラウザストレージへの認証情報の保存に失敗しました。容量上限やプライバシー設定を確認してください。',
  })
}

function writeTokenMap(map: Record<string, OAuthToken>): void {
  try {
    kvStore.setItem(TOKEN_MAP_STORAGE_KEY, JSON.stringify(map))
  } catch {
    throw createStorageWriteError()
  }
}

function parseTokenRecord(rawValue: unknown): OAuthToken | null {
  if (!rawValue || typeof rawValue !== 'object') return null
  const parsed = rawValue as Partial<OAuthToken>
  if (!parsed.access_token) return null
  return {
    access_token: parsed.access_token,
    refresh_token: parsed.refresh_token,
    token_type: parsed.token_type || 'Bearer',
    expires_at: parsed.expires_at ?? null,
  }
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function generateCodeVerifier(length = 64): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return base64UrlEncode(bytes)
}

async function computeCodeChallenge(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return base64UrlEncode(new Uint8Array(digest))
}

export function getRedirectUri(): string {
  if (import.meta.env.VITE_TAURI === 'true') {
    return TAURI_OAUTH_REDIRECT_URI
  }
  return `${window.location.origin}${window.location.pathname}`
}

export function getStoredAuthToken(
  config?: GitLabAuthScopeConfig,
): OAuthToken | null {
  try {
    const scopeKey = getGitLabAuthScopeKey(config)
    if (scopeKey) {
      const map = readTokenMap()
      const scoped = parseTokenRecord(map[scopeKey])
      if (scoped) return scoped
      return null
    }
    const raw = kvStore.getItem(TOKEN_STORAGE_KEY)
    if (!raw) return null
    return parseTokenRecord(JSON.parse(raw))
  } catch {
    return null
  }
}

export function saveAuthToken(
  token: OAuthToken,
  config?: GitLabAuthScopeConfig,
): void {
  const scopeKey = getGitLabAuthScopeKey(config)
  if (scopeKey) {
    const map = readTokenMap()
    map[scopeKey] = token
    writeTokenMap(map)
    return
  }
  try {
    kvStore.setItem(TOKEN_STORAGE_KEY, JSON.stringify(token))
  } catch {
    throw createStorageWriteError()
  }
}

export function clearAuthToken(config?: GitLabAuthScopeConfig): void {
  const scopeKey = getGitLabAuthScopeKey(config)
  if (scopeKey) {
    const map = readTokenMap()
    if (scopeKey in map) {
      delete map[scopeKey]
      try {
        writeTokenMap(map)
      } catch {
        // 削除系はストレージ制限・容量超過時でも no-op とする
      }
    }
  } else {
    try {
      kvStore.removeItem(TOKEN_STORAGE_KEY)
    } catch {
      // 削除系は no-op とする
    }
  }
  if (import.meta.env.VITE_TAURI !== 'true') {
    try {
      sessionStorage.removeItem(PKCE_PENDING_KEY)
    } catch {
      // 削除系は no-op とする
    }
  }
}

/**
 * OAuth リダイレクト前に保存した PKCE セッションの送信元ワークスペース ID を取得する。
 */
export function getPendingPkceWorkspaceId(): string | null {
  if (import.meta.env.VITE_TAURI === 'true') {
    return null
  }
  try {
    const raw = sessionStorage.getItem(PKCE_PENDING_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PendingPkceState>
    return typeof parsed.workspaceId === 'string' ? parsed.workspaceId : null
  } catch {
    return null
  }
}

export function isTokenExpired(token: OAuthToken, bufferSeconds = 60): boolean {
  if (token.expires_at === null) return false
  return Date.now() >= token.expires_at - bufferSeconds * 1000
}

async function buildPkceAuthorization(
  config: ByosConfig,
  options?: { workspaceId?: string },
): Promise<{ pending: PendingPkceState; authorizeUrl: string }> {
  if (!config.clientId) {
    throw createLocalizedError({
      en: 'OAuth Client ID is not configured',
      ja: 'OAuth Client ID が設定されていません',
    })
  }
  const baseUrl = validateByosUrl(config.gitlabUrl, { label: 'GitLab URL' })

  const codeVerifier = generateCodeVerifier()
  const codeChallenge = await computeCodeChallenge(codeVerifier)
  const state = generateCodeVerifier(24)
  const redirectUri = getRedirectUri()

  const pending: PendingPkceState = {
    codeVerifier,
    state,
    redirectUri,
    ...(options?.workspaceId ? { workspaceId: options.workspaceId } : {}),
    ...(getGitLabAuthScopeKey(config)
      ? { scopeKey: getGitLabAuthScopeKey(config) ?? undefined }
      : {}),
  }

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    state,
    scope: 'api',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  })

  const authorizeUrl = `${baseUrl}/oauth/authorize?${params.toString()}`
  validateByosUrl(authorizeUrl, {
    label: { en: 'OAuth authorization URL', ja: 'OAuth 認可 URL' },
  })
  return { pending, authorizeUrl }
}

function mapTauriLoopbackError(error: unknown): Error {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : ''
  if (message.includes('OAUTH_CANCELLED')) {
    return createLocalizedError({
      en: 'OAuth sign-in was cancelled',
      ja: 'OAuth ログインをキャンセルしました',
    })
  }
  if (message.includes('OAUTH_TIMEOUT')) {
    return createLocalizedError({
      en: 'OAuth sign-in timed out. Please try again',
      ja: 'OAuth ログインがタイムアウトしました。再度お試しください',
    })
  }
  return error instanceof Error ? error : new Error(message || 'OAuth error')
}

async function exchangeOAuthCallback(
  config: ByosConfig,
  pending: PendingPkceState | null,
  callback: OAuthCallbackPayload,
  fetchFn?: typeof fetch,
): Promise<OAuthToken> {
  const error = callback.error ?? null
  const errorDescription = callback.errorDescription ?? null
  const code = callback.code ?? null
  const state = callback.state ?? null

  if (error) {
    const safeDesc = errorDescription
      ? sanitizeErrorTextFragment(errorDescription)
      : null
    const safeError = sanitizeErrorTextFragment(error) ?? 'unknown_error'
    throw createLocalizedError({
      en: safeDesc || `OAuth authentication error: ${safeError}`,
      ja: safeDesc || `OAuth 認証エラー: ${safeError}`,
    })
  }

  if (!pending) {
    throw createLocalizedError({
      en: 'PKCE authentication session not found. Please sign in again',
      ja: 'PKCE 認証セッションが見つかりません。再度ログインしてください',
    })
  }
  if (!state || state !== pending.state) {
    throw createLocalizedError({
      en: 'OAuth state mismatch (CSRF verification error)',
      ja: 'OAuth state が一致しません（CSRF 検証エラー）',
    })
  }
  if (!code) {
    throw createLocalizedError({
      en: 'Authorization code not found',
      ja: '認可コードが見つかりません',
    })
  }

  const body = new URLSearchParams({
    client_id: config.clientId,
    code,
    grant_type: 'authorization_code',
    redirect_uri: pending.redirectUri,
    code_verifier: pending.codeVerifier,
  })

  return requestToken(config, body, fetchFn)
}

/**
 * Tauri 実行時に進行中の OAuth ループバック待ち受けをキャンセルする。
 */
export async function cancelTauriPkceLogin(): Promise<void> {
  if (import.meta.env.VITE_TAURI !== 'true') return
  await invokeTauri<void>('oauth_cancel_loopback')
}

/**
 * GitLab OAuth 2.0 PKCE 認可を開始する。
 * Web 版は認可画面へリダイレクトし（void）、Tauri 版はループバック待ち受け＋システムブラウザ起動で完了まで待機しトークンを返す。
 */
export async function startPkceLogin(
  config: ByosConfig,
  options?: { workspaceId?: string },
  fetchFn?: typeof fetch,
): Promise<OAuthToken | void> {
  const { pending, authorizeUrl } = await buildPkceAuthorization(
    config,
    options,
  )

  if (import.meta.env.VITE_TAURI === 'true') {
    let callback: OAuthCallbackPayload
    try {
      callback = await invokeTauri<OAuthCallbackPayload>(
        'oauth_start_loopback_login',
        {
          authorizeUrl,
          port: TAURI_OAUTH_LOOPBACK_PORT,
          expectedPath: TAURI_OAUTH_CALLBACK_PATH,
        },
      )
    } catch (error) {
      throw mapTauriLoopbackError(error)
    }
    return exchangeOAuthCallback(config, pending, callback, fetchFn)
  }

  try {
    sessionStorage.setItem(PKCE_PENDING_KEY, JSON.stringify(pending))
  } catch {
    throw createLocalizedError({
      en: 'Failed to save authentication session to browser storage. Check storage limits or privacy settings.',
      ja: 'ブラウザストレージへの認証セッションの保存に失敗しました。容量上限やプライバシー設定を確認してください。',
    })
  }
  window.location.assign(authorizeUrl)
}

async function requestToken(
  config: GitLabAuthScopeConfig,
  body: URLSearchParams,
  fetchFn?: typeof fetch,
): Promise<OAuthToken> {
  const baseUrl = validateByosUrl(config.gitlabUrl, { label: 'GitLab URL' })
  const effectiveFetch = fetchFn ?? getByosFetch()
  const response = await effectiveFetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
  })

  if (!response.ok) {
    throw await buildRemoteApiError(
      {
        en: 'Failed to obtain OAuth token',
        ja: 'OAuth トークン取得に失敗しました',
      },
      response,
    )
  }

  const data = (await response.json()) as {
    access_token: string
    refresh_token?: string
    token_type?: string
    expires_in?: number
  }

  const expiresAt =
    typeof data.expires_in === 'number'
      ? Date.now() + data.expires_in * 1000
      : null

  const token: OAuthToken = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    token_type: data.token_type ?? 'Bearer',
    expires_at: expiresAt,
  }
  saveAuthToken(token, config)
  return token
}

/**
 * OAuth コールバック URL の code / state を検証し、アクセストークンへ交換する。
 * コールバックでない場合は null を返す。
 */
export async function handlePkceCallback(
  config: ByosConfig,
  fetchFn?: typeof fetch,
): Promise<OAuthToken | null> {
  if (import.meta.env.VITE_TAURI === 'true') {
    return null
  }
  const params = new URLSearchParams(window.location.search)
  const error = params.get('error')
  const errorDescription = params.get('error_description')
  const code = params.get('code')
  const state = params.get('state')

  if (!error && !code) {
    return null
  }

  const cleanUrl = () => {
    params.delete('code')
    params.delete('state')
    params.delete('error')
    params.delete('error_description')
    const nextSearch = params.toString()
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
    window.history.replaceState(null, '', nextUrl)
  }

  if (error) {
    cleanUrl()
    return exchangeOAuthCallback(
      config,
      null,
      { error, errorDescription, code, state },
      fetchFn,
    )
  }

  let pending: PendingPkceState | null = null
  try {
    const pendingRaw = sessionStorage.getItem(PKCE_PENDING_KEY)
    sessionStorage.removeItem(PKCE_PENDING_KEY)
    if (pendingRaw) {
      const parsed = JSON.parse(pendingRaw) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        pending = parsed as PendingPkceState
      }
    }
  } catch {
    pending = null
  }
  cleanUrl()

  return exchangeOAuthCallback(
    config,
    pending,
    { error, errorDescription, code, state },
    fetchFn,
  )
}

/**
 * リフレッシュトークンを使ってアクセストークンを更新する。
 */
export async function refreshAccessToken(
  config: ByosConfig,
  token: OAuthToken,
  fetchFn?: typeof fetch,
): Promise<OAuthToken> {
  if (!token.refresh_token) {
    throw createLocalizedError({
      en: 'Refresh token not found. Please sign in again',
      ja: 'リフレッシュトークンが存在しません。再度ログインしてください',
    })
  }

  const body = new URLSearchParams({
    client_id: config.clientId,
    refresh_token: token.refresh_token,
    grant_type: 'refresh_token',
    redirect_uri: getRedirectUri(),
  })

  return requestToken(config, body, fetchFn)
}
