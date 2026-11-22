import {
  parseExportedNotesJson,
  parseWorkspaceDataJson,
  type ExportedNote,
} from '../domain'
import type { TagConfig } from '../types'
import type { ByosConfig } from './config'

export interface RemotePullResult {
  notes: ExportedNote[]
  tagConfigs: TagConfig[]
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
  /** update / delete / move 時の楽観的ロック用コミット ID */
  lastCommitId?: string | null
}

/**
 * 外部リモートストレージへの pull / push / 一括コミットを抽象化するインターフェース。
 */
export interface RemoteStorageProvider {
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

  push(options: {
    token: string
    notes: ExportedNote[]
    expectedRevision: string | null
    commitMessage?: string
  }): Promise<{ revision: string | null; etag: string | null }>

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
  constructor(message = 'リモートデータが他の変更によって更新されています') {
    super(message)
    this.name = 'RemoteConflictError'
  }
}

export class RemoteAuthError extends Error {
  constructor(message = '認証エラーが発生しました。再ログインしてください') {
    super(message)
    this.name = 'RemoteAuthError'
  }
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
  private readonly config: ByosConfig
  private readonly fetchFn: typeof fetch

  constructor(config: ByosConfig, fetchFn: typeof fetch = fetch) {
    this.config = config
    // window.fetch をクラスプロパティから直接呼ぶと Illegal invocation になるためラップする
    this.fetchFn = (...args) => fetchFn(...args)
  }

  private getFileApiUrl(filePath = this.config.filePath): string {
    const encodedProject = encodeURIComponent(this.config.projectId)
    const encodedPath = encodeURIComponent(filePath)
    const encodedBranch = encodeURIComponent(this.config.branch)
    return `${this.config.gitlabUrl}/api/v4/projects/${encodedProject}/repository/files/${encodedPath}?ref=${encodedBranch}`
  }

  private getFileRawApiUrl(filePath: string): string {
    const encodedProject = encodeURIComponent(this.config.projectId)
    const encodedPath = encodeURIComponent(filePath)
    const encodedBranch = encodeURIComponent(this.config.branch)
    return `${this.config.gitlabUrl}/api/v4/projects/${encodedProject}/repository/files/${encodedPath}/raw?ref=${encodedBranch}`
  }

  private getCommitsApiUrl(): string {
    const encodedProject = encodeURIComponent(this.config.projectId)
    return `${this.config.gitlabUrl}/api/v4/projects/${encodedProject}/repository/commits`
  }

  private getWriteApiUrl(filePath = this.config.filePath): string {
    const encodedProject = encodeURIComponent(this.config.projectId)
    const encodedPath = encodeURIComponent(filePath)
    return `${this.config.gitlabUrl}/api/v4/projects/${encodedProject}/repository/files/${encodedPath}`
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
    } else if (this.config.publicJsonUrl) {
      url = new URL(options.filePath, this.config.publicJsonUrl).toString()
    } else {
      return null
    }

    const response = await this.fetchFn(url, { method: 'GET', headers })
    if (response.status === 404) {
      return null
    }
    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError(
        `リモート画像の取得権限がありません (${response.status})`,
      )
    }
    if (!response.ok) {
      throw new Error(`リモート画像の取得に失敗しました (${response.status})`)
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
      throw new Error('GitLab プロジェクト ID が設定されていません')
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
        `リモートデータの取得権限がありません (${response.status})`,
      )
    }

    if (response.status === 404) {
      return {
        content: '',
        revision: null,
        etag: null,
        notModified: false,
        exists: false,
      }
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      throw new Error(`リモート取得に失敗しました (${response.status}): ${text}`)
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

    // 未認証かつ公開 JSON URL が明示されている場合はそちらから取得
    if (!token && !options?.filePath && this.config.publicJsonUrl) {
      return this.pullFromPublicUrl(this.config.publicJsonUrl, ifNoneMatch)
    }

    const raw = await this.pullRawFile({
      filePath: options?.filePath ?? this.config.filePath,
      token,
      ifNoneMatch,
    })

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
      revision: raw.revision,
      etag: raw.etag,
      notModified: false,
    }
  }

  private async pullFromPublicUrl(
    url: string,
    ifNoneMatch: string | null,
  ): Promise<RemotePullResult> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    }
    if (ifNoneMatch) {
      headers['If-None-Match'] = ifNoneMatch
    }

    const response = await this.fetchFn(url, {
      method: 'GET',
      headers,
    })

    if (response.status === 304) {
      return {
        notes: [],
        tagConfigs: [],
        revision: null,
        etag: ifNoneMatch,
        notModified: true,
      }
    }

    if (!response.ok) {
      throw new Error(`公開 JSON の取得に失敗しました (${response.status})`)
    }

    const rawJson = await response.text()
    const etag = response.headers.get('ETag')
    const lastModified = response.headers.get('Last-Modified')
    const revision = etag ?? lastModified ?? null

    if (!rawJson.trim()) {
      return {
        notes: [],
        tagConfigs: [],
        revision,
        etag,
        notModified: false,
      }
    }

    const parsed = JSON.parse(rawJson) as unknown
    if (Array.isArray(parsed)) {
      return {
        notes: parseExportedNotesJson(rawJson),
        tagConfigs: [],
        revision,
        etag,
        notModified: false,
      }
    }
    const wsData = parseWorkspaceDataJson(rawJson)
    return {
      notes: wsData.notes,
      tagConfigs: wsData.tag_configs,
      revision,
      etag,
      notModified: false,
    }
  }

  async push(options: {
    token: string
    notes: ExportedNote[]
    expectedRevision: string | null
    commitMessage?: string
  }): Promise<{ revision: string | null; etag: string | null }> {
    if (!this.config.projectId) {
      throw new Error('GitLab プロジェクト ID が設定されていません')
    }

    const jsonText = JSON.stringify(options.notes, null, 2)
    const encodedContent = encodeUtf8Base64(jsonText)
    const method = options.expectedRevision === null ? 'POST' : 'PUT'

    const body: Record<string, unknown> = {
      branch: this.config.branch,
      content: encodedContent,
      encoding: 'base64',
      commit_message:
        options.commitMessage ??
        `fragmenta: update notes (${new Date().toISOString()})`,
    }

    if (method === 'PUT' && options.expectedRevision) {
      body.last_commit_id = options.expectedRevision
    }

    const response = await this.fetchFn(this.getWriteApiUrl(), {
      method,
      headers: {
        Authorization: `Bearer ${options.token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    })

    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError(
        `リモートへの書き込み権限がありません (${response.status})`,
      )
    }

    if (response.status === 409) {
      throw new RemoteConflictError()
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      // GitLab PUT で last_commit_id 不一致時は 400 を返す場合がある
      if (
        response.status === 400 &&
        (text.includes('last_commit_id') ||
          text.includes('changed since you started'))
      ) {
        throw new RemoteConflictError()
      }
      throw new Error(`リモート保存に失敗しました (${response.status}): ${text}`)
    }

    // PUT/POST のレスポンスには last_commit_id が返らないため、続けて最新メタデータを軽く取得するか
    // レスポンスヘッダを参照し、確実な revision を得るため再取得する
    const pulled = await this.pull({ token: options.token })
    return {
      revision: pulled.revision,
      etag: pulled.etag,
    }
  }

  async commitBatch(options: {
    token: string
    actions: BatchCommitAction[]
    commitMessage?: string
  }): Promise<{ revision: string | null; etag: string | null }> {
    if (!this.config.projectId) {
      throw new Error('GitLab プロジェクト ID が設定されていません')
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
        `リモートへの書き込み権限がありません (${response.status})`,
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
      throw new Error(`リモート保存に失敗しました (${response.status}): ${text}`)
    }

    const commitData = (await response.json()) as { id?: string }
    const newRevision = commitData.id ?? null
    return {
      revision: newRevision,
      etag: null,
    }
  }
}
