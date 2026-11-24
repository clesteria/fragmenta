import {
  hasWebDavCredentials,
  type ByosConfig,
  type RemoteProviderType,
} from './config'
import {
  RemoteAuthError,
  RemoteConflictError,
  buildRemotePullResult,
  decodeBase64Bytes,
  encodeUtf8Base64,
  getContentTypeForPath,
  partitionNonAtomicActions,
  type BatchCommitAction,
  type RemotePullRawResult,
  type RemotePullResult,
  type RemoteStorageProvider,
} from './remoteStorage'

/**
 * セルフホスト・自宅サーバ向け WebDAV リモートストレージ実装。
 */
export class WebDavStorageProvider implements RemoteStorageProvider {
  readonly providerType: RemoteProviderType = 'webdav'
  private readonly config: ByosConfig
  private readonly fetchFn: typeof fetch

  constructor(config: ByosConfig, fetchFn: typeof fetch = fetch.bind(globalThis)) {
    this.config = config
    this.fetchFn = fetchFn
  }

  private getBaseUrl(): URL {
    const raw = this.config.webdavUrl.trim().replace(/\/+$/, '')
    if (!raw) {
      throw new Error('WebDAV URL が設定されていません')
    }
    return new URL(raw)
  }

  buildResourceUrl(relativePath: string, isDirectory = false): URL {
    const baseUrl = this.getBaseUrl()
    const baseSegments = baseUrl.pathname
      .split('/')
      .filter((seg) => seg.length > 0)
    const rootSegments = this.config.webdavRootPath
      .trim()
      .split('/')
      .filter((seg) => seg.length > 0)
      .map((seg) => encodeURIComponent(seg))
    const fileSegments = relativePath
      .trim()
      .split('/')
      .filter((seg) => seg.length > 0)
      .map((seg) => encodeURIComponent(seg))

    const joined = [...baseSegments, ...rootSegments, ...fileSegments].join('/')
    baseUrl.pathname = isDirectory ? `/${joined}/` : `/${joined}`
    return baseUrl
  }

  private buildAuthHeader(requireAuth: boolean): string | null {
    if (this.config.webdavAuthType === 'basic') {
      if (!this.config.webdavUsername.trim() || !this.config.webdavPassword) {
        if (requireAuth) {
          throw new RemoteAuthError(
            'WebDAV への書き込みにはユーザー名とパスワードが必要です',
          )
        }
        return null
      }
      return `Basic ${encodeUtf8Base64(`${this.config.webdavUsername.trim()}:${this.config.webdavPassword}`)}`
    }

    if (this.config.webdavAuthType === 'bearer') {
      if (!this.config.webdavToken.trim()) {
        if (requireAuth) {
          throw new RemoteAuthError(
            'WebDAV への書き込みには Bearer トークンが必要です',
          )
        }
        return null
      }
      return `Bearer ${this.config.webdavToken.trim()}`
    }

    if (requireAuth) {
      throw new RemoteAuthError(
        '読み取り専用（認証なし）設定のため WebDAV へ書き込みできません',
      )
    }
    return null
  }

  private buildRequestHeaders(
    extraHeaders: Record<string, string>,
    requireAuth: boolean,
  ): Record<string, string> {
    const headers: Record<string, string> = { ...extraHeaders }
    const authHeader = this.buildAuthHeader(requireAuth)
    if (authHeader) {
      headers.Authorization = authHeader
    }
    return headers
  }

  private async ensureParentDirectories(
    filePath: string,
    ensuredDirs: Set<string>,
  ): Promise<void> {
    const rootSegments = this.config.webdavRootPath
      .trim()
      .split('/')
      .filter((seg) => seg.length > 0)
    const dirSegments = filePath
      .trim()
      .split('/')
      .filter((seg) => seg.length > 0)
      .slice(0, -1)

    const allDirs: string[] = []
    const baseUrl = this.getBaseUrl()
    const basePath = baseUrl.pathname.replace(/\/+$/, '')

    const cumulative: string[] = []
    for (const seg of [...rootSegments, ...dirSegments]) {
      cumulative.push(encodeURIComponent(seg))
      allDirs.push(`${basePath}/${cumulative.join('/')}/`)
    }

    for (const dirPathname of allDirs) {
      if (ensuredDirs.has(dirPathname)) continue
      const dirUrl = this.getBaseUrl()
      dirUrl.pathname = dirPathname
      const response = await this.fetchFn(dirUrl.toString(), {
        method: 'MKCOL',
        headers: this.buildRequestHeaders({}, true),
      })

      if (response.status === 401 || response.status === 403) {
        throw new RemoteAuthError(
          `WebDAV ディレクトリの作成権限がありません (${response.status})`,
        )
      }

      // 201 Created / 200 / 204 に加え、既存ディレクトリに対する 405 / 301 / 302 / 409 は正常スキップ
      if (
        response.ok ||
        response.status === 405 ||
        response.status === 301 ||
        response.status === 302 ||
        response.status === 409
      ) {
        ensuredDirs.add(dirPathname)
        continue
      }

      const text = await response.text().catch(() => '')
      throw new Error(
        `WebDAV ディレクトリ作成に失敗しました (${response.status}): ${text}`,
      )
    }
  }

  async pullRawFile(options: {
    filePath: string
    token?: string | null
    ifNoneMatch?: string | null
  }): Promise<RemotePullRawResult> {
    const url = this.buildResourceUrl(options.filePath)
    const reqHeaders: Record<string, string> = {}
    if (options.ifNoneMatch) {
      reqHeaders['If-None-Match'] = options.ifNoneMatch
    }

    const response = await this.fetchFn(url.toString(), {
      method: 'GET',
      headers: this.buildRequestHeaders(reqHeaders, false),
    })

    if (response.status === 304) {
      return {
        content: '',
        revision: null,
        etag: options.ifNoneMatch ?? null,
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

    const content = await response.text()
    const etag = response.headers.get('ETag') ?? null
    return {
      content,
      revision: etag,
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
    const raw = await this.pullRawFile({
      filePath: options?.filePath ?? this.config.filePath,
      token: options?.token,
      ifNoneMatch: options?.ifNoneMatch,
    })
    return buildRemotePullResult(raw)
  }

  async pullBinaryFile(options: {
    filePath: string
    token?: string | null
  }): Promise<Blob | null> {
    const url = this.buildResourceUrl(options.filePath)
    const response = await this.fetchFn(url.toString(), {
      method: 'GET',
      headers: this.buildRequestHeaders({}, false),
    })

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

  private async putResource(
    item: BatchCommitAction,
    ensuredDirs: Set<string>,
  ): Promise<string | null> {
    await this.ensureParentDirectories(item.filePath, ensuredDirs)
    const url = this.buildResourceUrl(item.filePath)
    const bodyBytes =
      item.encoding === 'base64'
        ? decodeBase64Bytes(item.content ?? '')
        : new TextEncoder().encode(item.content ?? '')

    const reqHeaders: Record<string, string> = {
      'Content-Type': getContentTypeForPath(item.filePath),
    }
    if (item.action === 'create' && item.filePath.toLowerCase().endsWith('.json')) {
      reqHeaders['If-None-Match'] = '*'
    } else if (item.action === 'update' && item.lastCommitId) {
      reqHeaders['If-Match'] = item.lastCommitId
    }

    const bodyBuffer = new Uint8Array(bodyBytes.byteLength)
    bodyBuffer.set(bodyBytes)

    const response = await this.fetchFn(url.toString(), {
      method: 'PUT',
      headers: this.buildRequestHeaders(reqHeaders, true),
      body: bodyBuffer.buffer,
    })

    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError(
        `リモートへの書き込み権限がありません (${response.status})`,
      )
    }
    if (response.status === 409 || response.status === 412) {
      throw new RemoteConflictError()
    }
    if (!response.ok) {
      const text = await response.text().catch(() => '')
      throw new Error(`リモート保存に失敗しました (${response.status}): ${text}`)
    }

    return response.headers.get('ETag') ?? null
  }

  private async deleteResource(item: BatchCommitAction): Promise<void> {
    const url = this.buildResourceUrl(item.filePath)
    const reqHeaders: Record<string, string> = {}
    if (item.lastCommitId) {
      reqHeaders['If-Match'] = item.lastCommitId
    }

    const response = await this.fetchFn(url.toString(), {
      method: 'DELETE',
      headers: this.buildRequestHeaders(reqHeaders, true),
    })

    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError(
        `リモートファイルの削除権限がありません (${response.status})`,
      )
    }
    if (response.status === 409 || response.status === 412) {
      throw new RemoteConflictError()
    }
    if (response.status === 404) {
      return
    }
    if (!response.ok) {
      const text = await response.text().catch(() => '')
      throw new Error(`リモート削除に失敗しました (${response.status}): ${text}`)
    }
  }

  async commitBatch(options: {
    token: string
    actions: BatchCommitAction[]
    commitMessage?: string
  }): Promise<{ revision: string | null; etag: string | null }> {
    if (options.actions.length === 0) {
      return { revision: null, etag: null }
    }
    if (!hasWebDavCredentials(this.config)) {
      throw new RemoteAuthError(
        'WebDAV への書き込みには認証情報の設定が必要です',
      )
    }

    const { assetWrites, jsonWrites, deletes } = partitionNonAtomicActions(
      options.actions,
      'WebDAV プロバイダ',
    )

    const ensuredDirs = new Set<string>()
    for (const item of assetWrites) {
      await this.putResource(item, ensuredDirs)
    }

    let lastEtag: string | null = null
    for (const item of jsonWrites) {
      lastEtag = await this.putResource(item, ensuredDirs)
    }

    for (const item of deletes) {
      await this.deleteResource(item)
    }

    return {
      revision: lastEtag,
      etag: lastEtag,
    }
  }
}
