import { describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from './config'
import { RemoteAuthError, RemoteConflictError } from './remoteStorage'
import { WebDavStorageProvider } from './webdavStorage'

const webdavConfig: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 'webdav',
  webdavUrl: 'https://cloud.example.com/remote.php/dav/files/alice',
  webdavRootPath: 'fragmenta',
  webdavAuthType: 'basic',
  webdavUsername: 'alice',
  webdavPassword: 'app-password',
}

describe('WebDavStorageProvider', () => {
  it('リソース URL をルートパス・プレフィックス付きで正しく構築する', () => {
    const provider = new WebDavStorageProvider(webdavConfig)
    expect(provider.buildResourceUrl('data/ws-guide.json').toString()).toBe(
      'https://cloud.example.com/remote.php/dav/files/alice/fragmenta/data/ws-guide.json',
    )
    expect(provider.buildResourceUrl('images/ws-guide', true).toString()).toBe(
      'https://cloud.example.com/remote.php/dav/files/alice/fragmenta/images/ws-guide/',
    )
  })

  it('Basic / Bearer 認証ヘッダと 304 Not Modified ポーリングを処理する', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            version: 2,
            notes: [],
            tag_configs: [],
          }),
          { status: 200, headers: { ETag: '"dav-etag-1"' } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 304 }))

    const bearerProvider = new WebDavStorageProvider(
      {
        ...webdavConfig,
        webdavAuthType: 'bearer',
        webdavToken: 'token-xyz',
      },
      fetchMock,
    )

    const first = await bearerProvider.pull({ filePath: 'data/ws-guide.json' })
    expect(first.revision).toBe('"dav-etag-1"')
    const firstHeaders = (fetchMock.mock.calls[0]?.[1]?.headers ??
      {}) as Record<string, string>
    expect(firstHeaders.Authorization).toBe('Bearer token-xyz')

    const second = await bearerProvider.pull({
      filePath: 'data/ws-guide.json',
      ifNoneMatch: '"dav-etag-1"',
    })
    expect(second.notModified).toBe(true)
    expect(second.etag).toBe('"dav-etag-1"')
  })

  it('commitBatch は親ディレクトリ MKCOL（405 スキップ含む）→ 画像 PUT → JSON PUT → DELETE の順で実行する', async () => {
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
      if (method === 'MKCOL' && url.endsWith('/fragmenta/')) {
        return new Response(null, { status: 405 })
      }
      if (method === 'MKCOL') {
        return new Response(null, { status: 201 })
      }
      return new Response(null, {
        status: 200,
        headers: { ETag: '"dav-etag-2"' },
      })
    })

    const provider = new WebDavStorageProvider(webdavConfig, fetchMock)
    const result = await provider.commitBatch({
      token: 'webdav-credentials',
      actions: [
        {
          action: 'delete',
          filePath: 'images/ws-guide/old.webp',
        },
        {
          action: 'update',
          filePath: 'data/ws-guide.json',
          content: '{"version":2,"notes":[],"tag_configs":[]}',
          lastCommitId: '"dav-etag-1"',
        },
        {
          action: 'create',
          filePath: 'images/ws-guide/new.webp',
          content: 'AQID',
          encoding: 'base64',
        },
      ],
    })

    expect(result).toEqual({ revision: '"dav-etag-2"', etag: '"dav-etag-2"' })
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'MKCOL https://cloud.example.com/remote.php/dav/files/alice/fragmenta/',
      'MKCOL https://cloud.example.com/remote.php/dav/files/alice/fragmenta/images/',
      'MKCOL https://cloud.example.com/remote.php/dav/files/alice/fragmenta/images/ws-guide/',
      'PUT https://cloud.example.com/remote.php/dav/files/alice/fragmenta/images/ws-guide/new.webp',
      'MKCOL https://cloud.example.com/remote.php/dav/files/alice/fragmenta/data/',
      'PUT https://cloud.example.com/remote.php/dav/files/alice/fragmenta/data/ws-guide.json',
      'DELETE https://cloud.example.com/remote.php/dav/files/alice/fragmenta/images/ws-guide/old.webp',
    ])
    expect(calls[3].headers.Authorization).toMatch(/^Basic /)
    expect(calls[5].headers['If-Match']).toBe('"dav-etag-1"')
  })

  it('412 Precondition Failed 時は RemoteConflictError、認証情報未設定時の読み書きは RemoteAuthError にする', async () => {
    const conflictFetch = vi.fn<typeof fetch>(async (_input, init) => {
      if (init?.method === 'MKCOL') {
        return new Response(null, { status: 201 })
      }
      return new Response(null, { status: 412 })
    })

    const provider = new WebDavStorageProvider(webdavConfig, conflictFetch)
    await expect(
      provider.commitBatch({
        token: 'webdav-credentials',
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

    const unauthProvider = new WebDavStorageProvider(
      { ...webdavConfig, webdavPassword: '' },
      conflictFetch,
    )
    await expect(
      unauthProvider.pull({ filePath: 'data/ws-guide.json' }),
    ).rejects.toBeInstanceOf(RemoteAuthError)
    await expect(
      unauthProvider.commitBatch({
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
})
