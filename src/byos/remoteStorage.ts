import {
  parseExportedNotesJson,
  parseWorkspaceDataJson,
  type ExportedNote,
} from '../domain'
import type { Deck, TagConfig } from '../types'
import {
  validateByosUrl,
  type ByosConfig,
  type RemoteProviderType,
} from './config'

export interface RemotePullResult {
  notes: ExportedNote[]
  tagConfigs: TagConfig[]
  decks?: Deck[]
  revision: string | null
  etag: string | null
  notModified: boolean
}

export interface RemotePullRawResult {
  content: string
  revision: string | null
  etag: string | null
  notModified: boolean
  exists: boolean
}

export interface BatchCommitAction {
  action: 'create' | 'update' | 'delete' | 'move'
  filePath: string
  previousPath?: string
  /** create / update 時のファイル内容（UTF-8文字列 または Base64文字列） */
  content?: string
  /** content のエンコーディング（未指定時は 'text'） */
  encoding?: 'text' | 'base64'
  /** update / delete / move 時の楽観的ロック用ベースリビジョン（コミット ID / SHA 等） */
  lastCommitId?: string | null
}

/**
 * 外部リモートストレージへの pull / push / 一括コミットを抽象化するインターフェース。
 */
export interface RemoteStorageProvider {
  readonly providerType: RemoteProviderType

  pull(options?: {
    token?: string | null
    ifNoneMatch?: string | null
    filePath?: string
  }): Promise<RemotePullResult>

  pullRawFile(options: {
    filePath: string
    token?: string | null
    ifNoneMatch?: string | null
  }): Promise<RemotePullRawResult>

  pullBinaryFile(options: {
    filePath: string
    token?: string | null
  }): Promise<Blob | null>

  commitBatch(options: {
    token: string
    actions: BatchCommitAction[]
    commitMessage?: string
  }): Promise<{ revision: string | null; etag: string | null }>
}

/**
 * UTF-8 文字列を Base64 にエンコードする。
 */
export function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

/**
 * Base64 文字列を UTF-8 文字列にデコードする（改行を含む Base64 にも対応）。
 */
export function decodeUtf8Base64(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '')
  const binary = atob(cleaned)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder().decode(bytes)
}

export class RemoteConflictError extends Error {
  constructor(message = 'Remote data was updated by another change') {
    super(message)
    this.name = 'RemoteConflictError'
  }
}

/**
 * Base64 文字列をバイト配列へ変換する。
 */
export function decodeBase64Bytes(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, '')
  const binary = atob(cleaned)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/**
 * ファイル拡張子に応じた Content-Type を返す。
 */
export function getContentTypeForPath(filePath: string): string {
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.gif')) return 'image/gif'
  return 'application/octet-stream'
}

/**
 * 非原子ストレージ（S3 等）向けに commitBatch アクションを安全順序へ分類する。
 */
export function partitionNonAtomicActions(
  actions: BatchCommitAction[],
  providerLabel: string,
): {
  assetWrites: BatchCommitAction[]
  jsonWrites: BatchCommitAction[]
  deletes: BatchCommitAction[]
} {
  const assetWrites: BatchCommitAction[] = []
  const jsonWrites: BatchCommitAction[] = []
  const deletes: BatchCommitAction[] = []

  for (const action of actions) {
    if (action.action === 'move') {
      throw new Error(`${providerLabel} does not support the move action`)
    }
    if (action.action === 'delete') {
      deletes.push(action)
    } else if (action.filePath.toLowerCase().endsWith('.json')) {
      jsonWrites.push(action)
    } else {
      assetWrites.push(action)
    }
  }

  return { assetWrites, jsonWrites, deletes }
}

/**
 * 取得したワークスペース JSON 文字列を RemotePullResult へパースする共通ヘルパー。
 */
export function buildRemotePullResult(
  raw: RemotePullRawResult,
): RemotePullResult {
  if (raw.notModified) {
    return {
      notes: [],
      tagConfigs: [],
      revision: null,
      etag: raw.etag,
      notModified: true,
    }
  }

  if (!raw.exists || !raw.content.trim()) {
    return {
      notes: [],
      tagConfigs: [],
      revision: raw.revision,
      etag: raw.etag,
      notModified: false,
    }
  }

  const parsed = JSON.parse(raw.content) as unknown
  if (Array.isArray(parsed)) {
    return {
      notes: parseExportedNotesJson(raw.content),
      tagConfigs: [],
      revision: raw.revision,
      etag: raw.etag,
      notModified: false,
    }
  }
  const wsData = parseWorkspaceDataJson(raw.content)
  return {
    notes: wsData.notes,
    tagConfigs: wsData.tag_configs,
    decks: wsData.decks ?? [],
    revision: raw.revision,
    etag: raw.etag,
    notModified: false,
  }
}

export class RemoteAuthError extends Error {
  constructor(message = 'Authentication error occurred. Please sign in again') {
    super(message)
    this.name = 'RemoteAuthError'
  }
}

/**
 * JSON 保存成功後に不要画像削除等の後続処理が部分失敗したことを表すエラー。
 * 既に更新されたリモートリビジョンを保持し、未同期状態のまま再試行可能にする。
 */
export class RemotePartialSyncError extends Error {
  readonly updatedRevision: string | null
  readonly updatedEtag: string | null

  constructor(
    message: string,
    updatedRevision: string | null,
    updatedEtag: string | null,
  ) {
    super(message)
    this.name = 'RemotePartialSyncError'
    this.updatedRevision = updatedRevision
    this.updatedEtag = updatedEtag
  }
}

const MAX_ERROR_DETAIL_LENGTH = 120
const MAX_ERROR_BODY_SCAN_LENGTH = 16_384

/**
 * 制御文字・HTML タグ断片を除去し、最大長で切り詰める。
 */
export function sanitizeErrorTextFragment(
  raw: string,
  maxLength = MAX_ERROR_DETAIL_LENGTH,
): string | null {
  const cleaned = raw
    .replace(/<[^>]*>/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return null
  if (cleaned.length <= maxLength) return cleaned
  return `${cleaned.slice(0, maxLength)}...`
}

/**
 * 外部 API のエラーレスポンス本文から、原因切り分けに有用な短い識別子のみを安全に抽出する。
 * HTML エラーページや非構造化の生本文は露出させない。
 */
export function sanitizeRemoteErrorDetail(rawBody: string): string | null {
  const trimmed = rawBody.slice(0, MAX_ERROR_BODY_SCAN_LENGTH).trim()
  if (!trimmed) return null

  if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
    return null
  }

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const candidates = [
          parsed.error,
          parsed.code,
          parsed.error_description,
          parsed.message,
        ]
          .filter(
            (v): v is string => typeof v === 'string' && v.trim().length > 0,
          )
          .map((v) => sanitizeErrorTextFragment(v))
          .filter((v): v is string => Boolean(v))

        const unique: string[] = []
        for (const item of candidates) {
          if (!unique.includes(item)) unique.push(item)
        }
        if (unique.length > 0) {
          return sanitizeErrorTextFragment(unique.slice(0, 2).join(': '))
        }
      }
    } catch {
      // JSON パース失敗時は詳細なしとして扱う
    }
    return null
  }

  if (trimmed.startsWith('<')) {
    const codeMatch =
      /<(?:[a-zA-Z0-9_-]+:)?Code>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?Code>/i.exec(
        trimmed,
      )
    if (codeMatch?.[1]) {
      return sanitizeErrorTextFragment(codeMatch[1])
    }
    return null
  }

  return null
}

/**
 * 外部 API エラー用の整形済みメッセージを組み立てる。
 */
export function formatRemoteApiErrorMessage(
  baseMessage: string,
  status: number,
  rawBody?: string,
): string {
  const detail = rawBody ? sanitizeRemoteErrorDetail(rawBody) : null
  return detail
    ? `${baseMessage} (${status}: ${detail})`
    : `${baseMessage} (${status})`
}

/**
 * HTTP ステータスコードを保持する外部 API エラー。
 */
export class RemoteApiError extends Error {
  readonly status: number

  constructor(baseMessage: string, status: number, rawBody?: string) {
    super(formatRemoteApiErrorMessage(baseMessage, status, rawBody))
    this.name = 'RemoteApiError'
    this.status = status
  }
}

/**
 * 非 2xx の fetch Response から安全な Error インスタンスを生成する。
 */
export async function buildRemoteApiError(
  baseMessage: string,
  response: Response,
): Promise<RemoteApiError> {
  const text = await response.text().catch(() => '')
  return new RemoteApiError(baseMessage, response.status, text)
}

interface GitLabFileApiResponse {
  file_name: string
  file_path: string
  content: string
  encoding: string
  last_commit_id?: string
  commit_id?: string
}

/**
 * GitLab Repository Files API および公開 JSON URL を扱うリモートストレージ実装。
 */
export class GitLabStorageProvider implements RemoteStorageProvider {
  readonly providerType: RemoteProviderType = 'gitlab'
  private readonly config: ByosConfig
  private readonly fetchFn: typeof fetch

  constructor(config: ByosConfig, fetchFn: typeof fetch = fetch) {
    this.config = config
    // window.fetch をクラスプロパティから直接呼ぶと Illegal invocation になるためラップする
    this.fetchFn = (...args) => fetchFn(...args)
  }

  private getBaseUrl(): string {
    return validateByosUrl(this.config.gitlabUrl, { label: 'GitLab URL' })
  }

  private getFileApiUrl(filePath = this.config.filePath): string {
    const encodedProject = encodeURIComponent(this.config.projectId)
    const encodedPath = encodeURIComponent(filePath)
    const encodedBranch = encodeURIComponent(this.config.branch)
    return `${this.getBaseUrl()}/api/v4/projects/${encodedProject}/repository/files/${encodedPath}?ref=${encodedBranch}`
  }

  private getFileRawApiUrl(filePath: string): string {
    const encodedProject = encodeURIComponent(this.config.projectId)
    const encodedPath = encodeURIComponent(filePath)
    const encodedBranch = encodeURIComponent(this.config.branch)
    return `${this.getBaseUrl()}/api/v4/projects/${encodedProject}/repository/files/${encodedPath}/raw?ref=${encodedBranch}`
  }

  private getCommitsApiUrl(): string {
    const encodedProject = encodeURIComponent(this.config.projectId)
    return `${this.getBaseUrl()}/api/v4/projects/${encodedProject}/repository/commits`
  }

  private getProjectApiUrl(): string {
    const encodedProject = encodeURIComponent(this.config.projectId)
    return `${this.getBaseUrl()}/api/v4/projects/${encodedProject}`
  }

  private async verifyPublicProjectAccessible(): Promise<void> {
    let projectRes: Response | undefined
    try {
      projectRes = await this.fetchFn(this.getProjectApiUrl(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
      })
    } catch {
      return
    }
    if (!projectRes) return
    if (
      projectRes.status === 401 ||
      projectRes.status === 403 ||
      projectRes.status === 404
    ) {
      throw new RemoteAuthError(
        'This repository is private or inaccessible in read-only mode. Sign in to GitLab from Storage settings to view or edit.',
      )
    }
  }

  /**
   * 対象 GitLab プロジェクトの公開状態（visibility === 'public'）を確認する。
   */
  async isPublicProject(token?: string | null): Promise<boolean> {
    if (!this.config.projectId.trim()) return false
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    try {
      const response = await this.fetchFn(this.getProjectApiUrl(), {
        method: 'GET',
        headers,
      })
      if (!response.ok) return false
      const data = (await response.json()) as { visibility?: unknown }
      return data.visibility === 'public'
    } catch {
      return false
    }
  }

  async pullBinaryFile(options: {
    filePath: string
    token?: string | null
  }): Promise<Blob | null> {
    const token = options.token ?? null
    const headers: Record<string, string> = {}
    let url: string

    if (this.config.projectId) {
      url = this.getFileRawApiUrl(options.filePath)
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }
    } else {
      return null
    }

    const response = await this.fetchFn(url, { method: 'GET', headers })
    if (response.status === 404) {
      return null
    }
    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError(
        `Missing permission to fetch remote image (${response.status})`,
      )
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch remote image (${response.status})`)
    }
    return response.blob()
  }

  async pullRawFile(options: {
    filePath: string
    token?: string | null
    ifNoneMatch?: string | null
  }): Promise<RemotePullRawResult> {
    const token = options.token ?? null
    const ifNoneMatch = options.ifNoneMatch ?? null

    if (!this.config.projectId) {
      throw new Error('GitLab project ID is not configured')
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    if (ifNoneMatch) {
      headers['If-None-Match'] = ifNoneMatch
    }

    const response = await this.fetchFn(this.getFileApiUrl(options.filePath), {
      method: 'GET',
      headers,
    })

    if (response.status === 304) {
      return {
        content: '',
        revision: null,
        etag: ifNoneMatch,
        notModified: true,
        exists: true,
      }
    }

    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError(
        !token
          ? 'This repository is private or inaccessible in read-only mode. Sign in to GitLab from Storage settings to view or edit.'
          : `Missing permission to fetch remote data (${response.status})`,
      )
    }

    if (response.status === 404) {
      if (!token) {
        await this.verifyPublicProjectAccessible()
      }
      return {
        content: '',
        revision: null,
        etag: null,
        notModified: false,
        exists: false,
      }
    }

    if (!response.ok) {
      throw await buildRemoteApiError('Failed to fetch from remote', response)
    }

    const payload = (await response.json()) as GitLabFileApiResponse
    const content =
      payload.encoding === 'base64'
        ? decodeUtf8Base64(payload.content)
        : payload.content
    const revision =
      response.headers.get('X-Gitlab-Last-Commit-Id') ??
      payload.last_commit_id ??
      payload.commit_id ??
      response.headers.get('ETag') ??
      null
    const etag = response.headers.get('ETag') ?? revision

    return {
      content,
      revision,
      etag,
      notModified: false,
      exists: true,
    }
  }

  async pull(options?: {
    token?: string | null
    ifNoneMatch?: string | null
    filePath?: string
  }): Promise<RemotePullResult> {
    const token = options?.token ?? null
    const ifNoneMatch = options?.ifNoneMatch ?? null

    const raw = await this.pullRawFile({
      filePath: options?.filePath ?? this.config.filePath,
      token,
      ifNoneMatch,
    })
    return buildRemotePullResult(raw)
  }

  async commitBatch(options: {
    token: string
    actions: BatchCommitAction[]
    commitMessage?: string
  }): Promise<{ revision: string | null; etag: string | null }> {
    if (!this.config.projectId) {
      throw new Error('GitLab project ID is not configured')
    }
    if (options.actions.length === 0) {
      return { revision: null, etag: null }
    }

    const formattedActions = options.actions.map((item) => {
      const payload: Record<string, unknown> = {
        action: item.action,
        file_path: item.filePath,
      }
      if (item.previousPath) {
        payload.previous_path = item.previousPath
      }
      if (item.action === 'create' || item.action === 'update') {
        payload.content =
          item.encoding === 'base64'
            ? (item.content ?? '')
            : encodeUtf8Base64(item.content ?? '')
        payload.encoding = 'base64'
      }
      if (
        (item.action === 'update' ||
          item.action === 'delete' ||
          item.action === 'move') &&
        item.lastCommitId
      ) {
        payload.last_commit_id = item.lastCommitId
      }
      return payload
    })

    const response = await this.fetchFn(this.getCommitsApiUrl(), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        branch: this.config.branch,
        commit_message:
          options.commitMessage ??
          `fragmenta: batch update (${new Date().toISOString()})`,
        actions: formattedActions,
      }),
    })

    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError(
        `Missing permission to write to remote (${response.status})`,
      )
    }

    if (response.status === 409) {
      throw new RemoteConflictError()
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      if (
        response.status === 400 &&
        (text.includes('last_commit_id') ||
          text.includes('changed since you started') ||
          text.includes('already exists'))
      ) {
        throw new RemoteConflictError()
      }
      throw new Error(
        formatRemoteApiErrorMessage(
          'Failed to save to remote',
          response.status,
          text,
        ),
      )
    }

    const commitData = (await response.json()) as { id?: string }
    const newRevision = commitData.id ?? null
    return {
      revision: newRevision,
      etag: null,
    }
  }
}
