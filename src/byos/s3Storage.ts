import { createLocalizedError, resolveLocalizedErrorMessage } from '../domain'
import {
  hasS3Credentials,
  validateByosUrl,
  validateS3BucketName,
  type ByosConfig,
  type RemoteProviderType,
} from './config'
import { getByosFetch } from './httpTransport'
import {
  RemoteAuthError,
  RemoteConflictError,
  RemotePartialSyncError,
  buildRemoteApiError,
  buildRemotePullResult,
  decodeBase64Bytes,
  getContentTypeForPath,
  partitionNonAtomicActions,
  type BatchCommitAction,
  type RemotePullRawResult,
  type RemotePullResult,
  type RemoteStorageProvider,
} from './remoteStorage'
import { signS3Request } from './s3SigV4'

/**
 * S3 の ETag から比較用の論理リビジョンを導出する（Weak ETag の W/ プレフィックスを正規化）。
 */
function normalizeS3Revision(etag: string | null | undefined): string | null {
  if (!etag) return null
  const trimmed = etag.trim()
  if (!trimmed) return null
  const normalized = trimmed.replace(/^w\//i, '').trim()
  return normalized || null
}

/**
 * S3 の If-Match 条件付きリクエストに利用できる Strong ETag かどうかを判定する。
 */
function isStrongEtag(etag: string | null | undefined): etag is string {
  if (!etag) return false
  const trimmed = etag.trim()
  if (!trimmed) return false
  return !/^w\//i.test(trimmed)
}

/**
 * S3 互換オブジェクトストレージ（AWS S3 / Cloudflare R2 / MinIO 等）向けリモートストレージ実装。
 */
export class S3StorageProvider implements RemoteStorageProvider {
  readonly providerType: RemoteProviderType = 's3'
  private readonly config: ByosConfig
  private readonly fetchFn: typeof fetch

  constructor(config: ByosConfig, fetchFn?: typeof fetch) {
    this.config = config
    this.fetchFn = (...args) => (fetchFn ?? getByosFetch())(...args)
  }

  buildObjectUrl(
    filePath: string,
    options?: { preferPublicUrl?: boolean },
  ): URL {
    const cleanPath = filePath.trim().replace(/^\/+/, '')
    const encodedKey = cleanPath
      .split('/')
      .filter((seg) => seg.length > 0)
      .map((seg) => encodeURIComponent(seg))
      .join('/')

    const publicBase = this.config.s3PublicUrl.trim().replace(/\/+$/, '')
    if (options?.preferPublicUrl && publicBase) {
      const validatedPublicBase = validateByosUrl(publicBase, {
        label: 'Public read URL',
      })
      const publicUrl = new URL(validatedPublicBase)
      const basePath = publicUrl.pathname.replace(/\/+$/, '')
      publicUrl.pathname = `${basePath}/${encodedKey}`
      return publicUrl
    }

    const endpointRaw = this.config.s3Endpoint.trim().replace(/\/+$/, '')
    const bucket = this.config.s3Bucket.trim()
    if (!endpointRaw) {
      throw createLocalizedError({
        en: 'S3 endpoint URL is not configured',
        ja: 'S3 エンドポイント URL が設定されていません',
      })
    }
    if (!bucket) {
      throw createLocalizedError({
        en: 'S3 bucket name is not configured',
        ja: 'S3 バケット名が設定されていません',
      })
    }

    const validatedEndpoint = validateByosUrl(endpointRaw, {
      label: 'S3 Endpoint URL',
    })
    const validatedBucket = validateS3BucketName(bucket, {
      label: { en: 'S3 bucket name', ja: 'S3 バケット名' },
    })
    const baseUrl = new URL(validatedEndpoint)
    if (this.config.s3ForcePathStyle) {
      const basePath = baseUrl.pathname.replace(/\/+$/, '')
      baseUrl.pathname = `${basePath}/${encodeURIComponent(validatedBucket)}/${encodedKey}`
      return baseUrl
    }

    baseUrl.hostname = `${validatedBucket}.${baseUrl.hostname}`
    const basePath = baseUrl.pathname.replace(/\/+$/, '')
    baseUrl.pathname = `${basePath}/${encodedKey}`
    return baseUrl
  }

  private async buildHeaders(options: {
    method: string
    url: URL
    headers?: Record<string, string>
    body?: Uint8Array | string
    requireAuth?: boolean
  }): Promise<Record<string, string>> {
    const baseHeaders = { ...(options.headers ?? {}) }
    if (!hasS3Credentials(this.config)) {
      if (options.requireAuth) {
        throw new RemoteAuthError({
          en: 'Writing to S3 requires an Access Key ID and Secret Access Key',
          ja: 'S3 への書き込みには Access Key ID と Secret Access Key が必要です',
        })
      }
      return baseHeaders
    }

    return signS3Request({
      method: options.method,
      url: options.url,
      headers: baseHeaders,
      body: options.body,
      region: this.config.s3Region || 'auto',
      accessKeyId: this.config.s3AccessKeyId,
      secretAccessKey: this.config.s3SecretAccessKey,
    })
  }

  /**
   * 冪等な GET リクエストで一時的なネットワークエラー（Failed to fetch 等）が発生した場合に 1 回だけリトライする。
   */
  private async fetchGetWithRetry(
    url: string,
    init: RequestInit,
  ): Promise<Response> {
    try {
      return await this.fetchFn(url, init)
    } catch (firstErr) {
      if (firstErr instanceof DOMException && firstErr.name === 'AbortError') {
        throw firstErr
      }
      await new Promise((resolve) => setTimeout(resolve, 100))
      return await this.fetchFn(url, init)
    }
  }

  async pullRawFile(options: {
    filePath: string
    token?: string | null
    ifNoneMatch?: string | null
  }): Promise<RemotePullRawResult> {
    const url = this.buildObjectUrl(options.filePath, {
      preferPublicUrl: !hasS3Credentials(this.config),
    })
    // S3 互換ストレージでは If-None-Match に対する 304 Not Modified 応答に CORS ヘッダが付与されず
    // ブラウザで Failed to fetch になる場合があるため、条件付きヘッダは送らず常に no-store で GET する。
    const headers = await this.buildHeaders({
      method: 'GET',
      url,
      requireAuth: false,
    })

    let response: Response
    try {
      response = await this.fetchGetWithRetry(url.toString(), {
        method: 'GET',
        headers,
        cache: 'no-store',
      })
    } catch (err) {
      if (!hasS3Credentials(this.config)) {
        if (import.meta.env.VITE_TAURI === 'true') {
          throw createLocalizedError(
            {
              en: 'Failed to access public data (check bucket Public Read settings or endpoint anonymous access support)',
              ja: '公開データへのアクセスに失敗しました（バケットの Public Read 設定、またはエンドポイントが匿名アクセスに対応しているか確認してください）',
            },
            { cause: err },
          )
        }
        throw createLocalizedError(
          {
            en: 'Failed to access public data (check bucket Public Read / CORS settings or endpoint anonymous access support)',
            ja: '公開データへのアクセスに失敗しました（バケットの Public Read / CORS 設定、またはエンドポイントが匿名アクセスに対応しているか確認してください）',
          },
          { cause: err },
        )
      }
      throw err
    }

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
      throw new RemoteAuthError({
        en: `Missing permission to fetch remote data (${response.status})`,
        ja: `リモートデータの取得権限がありません (${response.status})`,
      })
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
      throw await buildRemoteApiError(
        {
          en: 'Failed to fetch from remote',
          ja: 'リモート取得に失敗しました',
        },
        response,
      )
    }

    const content = await response.text()
    const etag = response.headers.get('ETag') ?? null
    return {
      content,
      revision: normalizeS3Revision(etag),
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
      filePath: options?.filePath ?? 'notes.json',
      token: options?.token,
      ifNoneMatch: options?.ifNoneMatch,
    })
    return buildRemotePullResult(raw)
  }

  async pullBinaryFile(options: {
    filePath: string
    token?: string | null
  }): Promise<Blob | null> {
    const url = this.buildObjectUrl(options.filePath, {
      preferPublicUrl: !hasS3Credentials(this.config),
    })
    const headers = await this.buildHeaders({
      method: 'GET',
      url,
      requireAuth: false,
    })

    let response: Response
    try {
      response = await this.fetchGetWithRetry(url.toString(), {
        method: 'GET',
        headers,
      })
    } catch (err) {
      if (!hasS3Credentials(this.config)) {
        if (import.meta.env.VITE_TAURI === 'true') {
          throw createLocalizedError(
            {
              en: 'Failed to access public data (check bucket Public Read settings or endpoint anonymous access support)',
              ja: '公開データへのアクセスに失敗しました（バケットの Public Read 設定、またはエンドポイントが匿名アクセスに対応しているか確認してください）',
            },
            { cause: err },
          )
        }
        throw createLocalizedError(
          {
            en: 'Failed to access public data (check bucket Public Read / CORS settings or endpoint anonymous access support)',
            ja: '公開データへのアクセスに失敗しました（バケットの Public Read / CORS 設定、またはエンドポイントが匿名アクセスに対応しているか確認してください）',
          },
          { cause: err },
        )
      }
      throw err
    }

    if (response.status === 404) {
      return null
    }
    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError({
        en: `Missing permission to fetch remote image (${response.status})`,
        ja: `リモート画像の取得権限がありません (${response.status})`,
      })
    }
    if (!response.ok) {
      throw createLocalizedError({
        en: `Failed to fetch remote image (${response.status})`,
        ja: `リモート画像の取得に失敗しました (${response.status})`,
      })
    }
    return response.blob()
  }

  private async putObject(item: BatchCommitAction): Promise<string | null> {
    const url = this.buildObjectUrl(item.filePath)
    const bodyBytes =
      item.encoding === 'base64'
        ? decodeBase64Bytes(item.content ?? '')
        : new TextEncoder().encode(item.content ?? '')

    const reqHeaders: Record<string, string> = {
      'Content-Type': getContentTypeForPath(item.filePath),
    }
    if (
      item.action === 'create' &&
      item.filePath.toLowerCase().endsWith('.json')
    ) {
      reqHeaders['If-None-Match'] = '*'
    } else if (item.action === 'update' && isStrongEtag(item.lastCommitId)) {
      reqHeaders['If-Match'] = item.lastCommitId.trim()
    }

    const headers = await this.buildHeaders({
      method: 'PUT',
      url,
      headers: reqHeaders,
      body: bodyBytes,
      requireAuth: true,
    })

    const bodyBuffer = new Uint8Array(bodyBytes.byteLength)
    bodyBuffer.set(bodyBytes)

    const response = await this.fetchFn(url.toString(), {
      method: 'PUT',
      headers,
      body: bodyBuffer.buffer,
    })

    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError({
        en: `Missing permission to write to remote (${response.status})`,
        ja: `リモートへの書き込み権限がありません (${response.status})`,
      })
    }
    if (response.status === 409 || response.status === 412) {
      throw new RemoteConflictError()
    }
    if (!response.ok) {
      throw await buildRemoteApiError(
        {
          en: 'Failed to save to remote',
          ja: 'リモート保存に失敗しました',
        },
        response,
      )
    }

    return response.headers.get('ETag') ?? null
  }

  /**
   * PUT レスポンスで ETag が返却されなかった場合（CORS や一部プロバイダ仕様）に HEAD で ETag を補完する。
   */
  private async headObject(filePath: string): Promise<string | null> {
    try {
      const url = this.buildObjectUrl(filePath)
      const headers = await this.buildHeaders({
        method: 'HEAD',
        url,
        requireAuth: false,
      })
      const response = await this.fetchFn(url.toString(), {
        method: 'HEAD',
        headers,
        cache: 'no-store',
      })
      if (!response.ok) return null
      return response.headers.get('ETag') ?? null
    } catch {
      return null
    }
  }

  private async deleteObject(item: BatchCommitAction): Promise<void> {
    const url = this.buildObjectUrl(item.filePath)
    const reqHeaders: Record<string, string> = {}
    if (isStrongEtag(item.lastCommitId)) {
      reqHeaders['If-Match'] = item.lastCommitId.trim()
    }

    const headers = await this.buildHeaders({
      method: 'DELETE',
      url,
      headers: reqHeaders,
      requireAuth: true,
    })

    const response = await this.fetchFn(url.toString(), {
      method: 'DELETE',
      headers,
    })

    if (response.status === 401 || response.status === 403) {
      throw new RemoteAuthError({
        en: `Missing permission to delete remote file (${response.status})`,
        ja: `リモートファイルの削除権限がありません (${response.status})`,
      })
    }
    if (response.status === 409 || response.status === 412) {
      throw new RemoteConflictError()
    }
    if (response.status === 404) {
      return
    }
    if (!response.ok) {
      throw await buildRemoteApiError(
        {
          en: 'Failed to delete from remote',
          ja: 'リモート削除に失敗しました',
        },
        response,
      )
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

    const { assetWrites, jsonWrites, deletes } = partitionNonAtomicActions(
      options.actions,
      { en: 'S3-compatible provider', ja: 'S3 互換プロバイダ' },
    )

    // 非原子同期の安全順序: ① 画像等アセット PUT → ② JSON PUT（競合検知） → ③ 不要アセット DELETE
    for (const item of assetWrites) {
      await this.putObject(item)
    }

    let lastEtag: string | null = null
    let lastJsonPath: string | null = null
    for (const item of jsonWrites) {
      lastEtag = await this.putObject(item)
      lastJsonPath = item.filePath
    }
    if (lastEtag === null && lastJsonPath !== null) {
      lastEtag = await this.headObject(lastJsonPath)
    }

    const normalizedRevision = normalizeS3Revision(lastEtag)

    for (const item of deletes) {
      try {
        await this.deleteObject(item)
      } catch (err) {
        if (err instanceof RemoteAuthError) {
          throw err
        }
        const detailEn = resolveLocalizedErrorMessage(err, 'en')
        const detailJa = resolveLocalizedErrorMessage(err, 'ja')
        throw new RemotePartialSyncError(
          {
            en: `Card data was saved, but some image sync operations failed (${detailEn}). Please retry.`,
            ja: `Card データの保存は完了しましたが、一部の画像同期処理に失敗しました（${detailJa}）。再試行してください。`,
          },
          normalizedRevision,
          lastEtag,
        )
      }
    }

    return {
      revision: normalizedRevision,
      etag: lastEtag,
    }
  }
}
