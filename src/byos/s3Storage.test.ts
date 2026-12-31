import { describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from './config'
import {
  RemoteAuthError,
  RemoteConflictError,
  RemotePartialSyncError,
} from './remoteStorage'
import { S3StorageProvider } from './s3Storage'

const s3Config: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 's3',
  s3Endpoint: 'https://r2.example.com',
  s3Region: 'auto',
  s3Bucket: 'fragmenta-bucket',
  s3AccessKeyId: 'AKIAEXAMPLE',
  s3SecretAccessKey: 'secret-example',
  s3ForcePathStyle: true,
}

describe('S3StorageProvider', () => {
  it('Path-Style と Virtual-Hosted-Style の URL を正しく構築する', () => {
    const pathStyle = new S3StorageProvider(s3Config)
    expect(pathStyle.buildObjectUrl('ws-guide/notes.json').toString()).toBe(
      'https://r2.example.com/fragmenta-bucket/ws-guide/notes.json',
    )

    const virtualHosted = new S3StorageProvider({
      ...s3Config,
      s3ForcePathStyle: false,
    })
    expect(virtualHosted.buildObjectUrl('ws-guide/notes.json').toString()).toBe(
      'https://fragmenta-bucket.r2.example.com/ws-guide/notes.json',
    )
  })

  it('buildObjectUrl は s3ForcePathStyle にかかわらず不正な s3Bucket を拒否し、s3PublicUrl 早期 return は妨げない', () => {
    for (const s3ForcePathStyle of [true, false]) {
      for (const badBucket of [
        'ab',
        'UpperCase',
        'double..dot',
        '192.168.1.1',
        'evil/path',
        'evil@host',
      ]) {
        const provider = new S3StorageProvider({
          ...s3Config,
          s3Bucket: badBucket,
          s3ForcePathStyle,
        })
        expect(() => provider.buildObjectUrl('ws-guide/notes.json')).toThrow(
          /Invalid S3 bucket name format/,
        )
      }
    }

    // s3PublicUrl のみの読み取り専用構成ではバケット名が空でも URL 構築できる
    const publicOnly = new S3StorageProvider({
      ...s3Config,
      s3Endpoint: '',
      s3Bucket: '',
      s3PublicUrl: 'https://pub-1234.r2.dev',
    })
    expect(
      publicOnly
        .buildObjectUrl('ws-guide/notes.json', { preferPublicUrl: true })
        .toString(),
    ).toBe('https://pub-1234.r2.dev/ws-guide/notes.json')
  })

  it('未認証時は署名なしで公開閲覧 GET を送り、pull を処理する（304 応答も処理できる）', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            version: 2,
            notes: [
              {
                id: 'n1',
                next_note_ids: [],
                content: '公開メモ',
                color: 'default',
                is_pinned: false,
                created_at: '2026-11-25T00:00:00.000Z',
                updated_at: '2026-11-25T00:00:00.000Z',
                tags: ['公開'],
              },
            ],
            tag_configs: [],
          }),
          { status: 200, headers: { ETag: '"etag-v1"' } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 304 }))

    const publicProvider = new S3StorageProvider(
      { ...s3Config, s3AccessKeyId: '', s3SecretAccessKey: '' },
      fetchMock,
    )

    const first = await publicProvider.pull({ filePath: 'data/ws-guide.json' })
    expect(first.notModified).toBe(false)
    expect(first.revision).toBe('"etag-v1"')
    expect(first.notes).toHaveLength(1)
    const firstHeaders = (fetchMock.mock.calls[0]?.[1]?.headers ??
      {}) as Record<string, string>
    expect(firstHeaders.Authorization).toBeUndefined()

    const second = await publicProvider.pull({
      filePath: 'data/ws-guide.json',
      ifNoneMatch: '"etag-v1"',
    })
    expect(second.notModified).toBe(true)
    expect(second.etag).toBe('"etag-v1"')
  })

  it('commitBatch は「画像 PUT → JSON PUT → 不要画像 DELETE」の安全順序で実行する', async () => {
    const calls: Array<{
      method: string
      url: string
      headers: Record<string, string>
    }> = []
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()
      const method = init?.method ?? 'GET'
      const headers = (init?.headers ?? {}) as Record<string, string>
      calls.push({ method, url, headers })
      return new Response(null, { status: 200, headers: { ETag: '"etag-v2"' } })
    })

    const provider = new S3StorageProvider(s3Config, fetchMock)
    const result = await provider.commitBatch({
      token: 's3-sigv4',
      actions: [
        {
          action: 'delete',
          filePath: 'ws-guide/images/old.webp',
        },
        {
          action: 'update',
          filePath: 'data/ws-guide.json',
          content: '{"version":2,"notes":[],"tag_configs":[]}',
          lastCommitId: '"etag-v1"',
        },
        {
          action: 'create',
          filePath: 'ws-guide/images/new.webp',
          content: 'AQID',
          encoding: 'base64',
        },
      ],
    })

    expect(result).toEqual({ revision: '"etag-v2"', etag: '"etag-v2"' })
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'PUT https://r2.example.com/fragmenta-bucket/ws-guide/images/new.webp',
      'PUT https://r2.example.com/fragmenta-bucket/data/ws-guide.json',
      'DELETE https://r2.example.com/fragmenta-bucket/ws-guide/images/old.webp',
    ])
    expect(calls[1].headers['if-match']).toBe('"etag-v1"')
    expect(calls[1].headers.Authorization).toMatch(/^AWS4-HMAC-SHA256 /)
  })

  it('If-Match 競合（412）時は RemoteConflictError を送出し、キー未設定時の書き込みは RemoteAuthError にする', async () => {
    const conflictFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 412 }))
    const provider = new S3StorageProvider(s3Config, conflictFetch)

    await expect(
      provider.commitBatch({
        token: 's3-sigv4',
        actions: [
          {
            action: 'update',
            filePath: 'data/ws-guide.json',
            content: '{}',
            lastCommitId: '"stale"',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(RemoteConflictError)

    const readOnlyProvider = new S3StorageProvider(
      { ...s3Config, s3AccessKeyId: '', s3SecretAccessKey: '' },
      conflictFetch,
    )
    await expect(
      readOnlyProvider.commitBatch({
        token: '',
        actions: [
          {
            action: 'create',
            filePath: 'data/ws-guide.json',
            content: '{}',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(RemoteAuthError)
  })

  it('s3PublicUrl 設定時は未認証 GET でバケット名なしの公開 URL を使い、認証時は s3Endpoint を使う', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({ version: 2, notes: [], tag_configs: [] }),
        { status: 200, headers: { ETag: '"pub-etag"' } },
      )
    })

    const publicOnlyConfig: ByosConfig = {
      ...s3Config,
      s3Endpoint: '',
      s3Bucket: '',
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
      s3PublicUrl: 'https://pub-1234.r2.dev/',
    }
    const publicProvider = new S3StorageProvider(publicOnlyConfig, fetchMock)
    await publicProvider.pull({ filePath: 'data/ws-guide.json' })
    await publicProvider.pullBinaryFile({ filePath: 'ws-guide/images/a.webp' })

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://pub-1234.r2.dev/data/ws-guide.json',
    )
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'https://pub-1234.r2.dev/ws-guide/images/a.webp',
    )

    const authedProvider = new S3StorageProvider(
      { ...s3Config, s3PublicUrl: 'https://pub-1234.r2.dev' },
      fetchMock,
    )
    await authedProvider.pull({ filePath: 'data/ws-guide.json' })
    expect(fetchMock.mock.calls[2]?.[0]).toBe(
      'https://r2.example.com/fragmenta-bucket/data/ws-guide.json',
    )
  })

  it('未認証の公開データアクセス失敗時のエラー文言は VITE_TAURI で CORS 表記を出し分ける', async () => {
    const publicOnlyConfig: ByosConfig = {
      ...s3Config,
      s3Endpoint: '',
      s3Bucket: '',
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
      s3PublicUrl: 'https://pub-1234.r2.dev',
    }
    const failingFetch = vi.fn<typeof fetch>(async () => {
      throw new TypeError('network error')
    })
    const provider = new S3StorageProvider(publicOnlyConfig, failingFetch)

    await expect(
      provider.pullRawFile({ filePath: 'data/ws-guide.json' }),
    ).rejects.toThrow(/CORS/)
    await expect(
      provider.pullBinaryFile({ filePath: 'ws-guide/images/a.webp' }),
    ).rejects.toThrow(/CORS/)

    vi.stubEnv('VITE_TAURI', 'true')
    try {
      await expect(
        provider.pullRawFile({ filePath: 'data/ws-guide.json' }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof Error &&
          err.message.includes('Public Read') &&
          !err.message.includes('CORS'),
      )
      await expect(
        provider.pullBinaryFile({ filePath: 'ws-guide/images/a.webp' }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof Error &&
          err.message.includes('Public Read') &&
          !err.message.includes('CORS'),
      )
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('JSON PUT 成功後に不要画像 DELETE が失敗した場合は RemotePartialSyncError で更新済みリビジョンを通知する', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 200,
          headers: { ETag: '"etag-json-new"' },
        }),
      )
      .mockResolvedValueOnce(new Response('server error', { status: 500 }))

    const provider = new S3StorageProvider(s3Config, fetchMock)
    await expect(
      provider.commitBatch({
        token: 'sigv4',
        actions: [
          {
            action: 'update',
            filePath: 'data/ws-guide.json',
            content: '{"version":2,"notes":[],"tag_configs":[]}',
            lastCommitId: '"etag-json-old"',
          },
          {
            action: 'delete',
            filePath: 'ws-guide/images/old.webp',
          },
        ],
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof RemotePartialSyncError &&
        err.updatedRevision === '"etag-json-new"' &&
        err.updatedEtag === '"etag-json-new"',
    )
  })

  it('Weak ETag (W/"...") の場合は update / delete で If-Match を付与せず、GET でも If-None-Match を付与しない', async () => {
    const calls: Array<{
      method: string
      headers: Record<string, string>
    }> = []
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const method = init?.method ?? 'GET'
      const headers = (init?.headers ?? {}) as Record<string, string>
      calls.push({ method, headers })
      if (method === 'GET') {
        return new Response(
          JSON.stringify({ version: 2, notes: [], tag_configs: [] }),
          { status: 200, headers: { ETag: 'W/"weak-etag-1"' } },
        )
      }
      return new Response(null, {
        status: 200,
        headers: { ETag: '"etag-new"' },
      })
    })

    const provider = new S3StorageProvider(s3Config, fetchMock)
    const pulled = await provider.pull({ filePath: 'data/ws-guide.json' })
    expect(pulled.etag).toBe('W/"weak-etag-1"')
    expect(pulled.revision).toBe('"weak-etag-1"')

    const polled = await provider.pull({
      filePath: 'data/ws-guide.json',
      ifNoneMatch: pulled.etag,
    })
    expect(polled.notModified).toBe(false)
    expect(polled.revision).toBe('"weak-etag-1"')
    expect(calls[1]?.headers['if-none-match']).toBeUndefined()

    const pushed = await provider.commitBatch({
      token: 'sigv4',
      actions: [
        {
          action: 'update',
          filePath: 'data/ws-guide.json',
          content: '{"version":2,"notes":[],"tag_configs":[]}',
          lastCommitId: pulled.etag,
        },
        {
          action: 'delete',
          filePath: 'ws-guide/images/old.webp',
          lastCommitId: 'w/"weak-etag-2"',
        },
      ],
    })

    expect(pushed.etag).toBe('"etag-new"')
    expect(pushed.revision).toBe('"etag-new"')
    expect(calls[2]?.method).toBe('PUT')
    expect(calls[2]?.headers['if-match']).toBeUndefined()
    expect(calls[3]?.method).toBe('DELETE')
    expect(calls[3]?.headers['if-match']).toBeUndefined()
  })

  it('PUT レスポンスに ETag が含まれない場合は HEAD で確定 ETag を補完し、Weak ETag でも revision を正規化する', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const method = init?.method ?? 'GET'
      calls.push(method)
      if (method === 'PUT') {
        return new Response(null, { status: 200 })
      }
      if (method === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { ETag: 'W/"etag-from-head"' },
        })
      }
      return new Response(null, { status: 404 })
    })

    const provider = new S3StorageProvider(s3Config, fetchMock)
    const pushed = await provider.commitBatch({
      token: 'sigv4',
      actions: [
        {
          action: 'update',
          filePath: 'data/ws-guide.json',
          content: '{"version":2,"notes":[],"tag_configs":[]}',
          lastCommitId: '"etag-old"',
        },
      ],
    })

    expect(calls).toEqual(['PUT', 'HEAD'])
    expect(pushed.etag).toBe('W/"etag-from-head"')
    expect(pushed.revision).toBe('"etag-from-head"')
  })

  it('PUT レスポンスに ETag がなく HEAD も失敗した場合はエラーにせず null へフォールバックする', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const method = init?.method ?? 'GET'
      if (method === 'PUT') {
        return new Response(null, { status: 200 })
      }
      throw new Error('HEAD not allowed by CORS')
    })

    const provider = new S3StorageProvider(s3Config, fetchMock)
    const pushed = await provider.commitBatch({
      token: 'sigv4',
      actions: [
        {
          action: 'create',
          filePath: 'data/ws-guide.json',
          content: '{"version":2,"notes":[],"tag_configs":[]}',
        },
      ],
    })

    expect(pushed.etag).toBeNull()
    expect(pushed.revision).toBeNull()
  })

  it('pullRawFile は ifNoneMatch 指定時も If-None-Match を送信せず常に cache: no-store を渡す', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response('{}', { status: 200, headers: { ETag: '"v1"' } }),
      )
      .mockResolvedValueOnce(
        new Response('{}', { status: 200, headers: { ETag: '"v1"' } }),
      )

    const provider = new S3StorageProvider(s3Config, fetchMock)
    await provider.pullRawFile({ filePath: 'workspaces.json' })
    await provider.pullRawFile({
      filePath: 'workspaces.json',
      ifNoneMatch: '"v1"',
    })

    expect(fetchMock.mock.calls[0]?.[1]?.cache).toBe('no-store')
    expect(fetchMock.mock.calls[1]?.[1]?.cache).toBe('no-store')
    const secondHeaders = (fetchMock.mock.calls[1]?.[1]?.headers ??
      {}) as Record<string, string>
    expect(secondHeaders['if-none-match']).toBeUndefined()
  })

  it('pullRawFile は初回 fetch が一時的なネットワークエラー (Failed to fetch) で失敗しても 1 回だけリトライして成功する', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        new Response('{"version":2,"notes":[],"tag_configs":[]}', {
          status: 200,
          headers: { ETag: '"retry-ok"' },
        }),
      )

    const provider = new S3StorageProvider(s3Config, fetchMock)
    const pulled = await provider.pullRawFile({
      filePath: 'data/ws-guide.json',
      ifNoneMatch: '"old"',
    })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(pulled.revision).toBe('"retry-ok"')
  })

  it('pullRawFile は HTTP 401 等の応答時はリトライせず即座にエラーを送出する', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('Forbidden', { status: 403 }))

    const provider = new S3StorageProvider(s3Config, fetchMock)
    await expect(
      provider.pullRawFile({ filePath: 'data/ws-guide.json' }),
    ).rejects.toThrow(RemoteAuthError)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
