import { describe, expect, it, vi } from 'vitest'
import { resolveLocalizedErrorMessage } from '../domain'
import { getDefaultByosConfig, type ByosConfig } from './config'
import {
  GitLabStorageProvider,
  RemoteApiError,
  RemoteAuthError,
  RemoteConflictError,
  RemotePartialSyncError,
  buildRemoteApiError,
  buildRemotePullResult,
  decodeBase64Bytes,
  decodeUtf8Base64,
  encodeUtf8Base64,
  formatRemoteApiErrorMessage,
  getContentTypeForPath,
  partitionNonAtomicActions,
  sanitizeErrorTextFragment,
  sanitizeRemoteErrorDetail,
} from './remoteStorage'

const baseConfig: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 'gitlab',
  gitlabUrl: 'https://gitlab.com',
  projectId: 'example-user/fragmenta-data',
  branch: 'main',
  clientId: 'client-1',
}

describe('GitLabStorageProvider', () => {
  it('UTF-8 Base64 エンコード・デコードがマルチバイト文字を保持する', () => {
    const original = JSON.stringify({ content: '創作設定🌟日本語テスト' })
    const encoded = encodeUtf8Base64(original)
    expect(decodeUtf8Base64(encoded)).toBe(original)
  })

  it('commitBatch が GitLab Commits API へ複数アクションを base64 で送信する', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ id: 'commit-sha-123' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as unknown as typeof fetch

    const provider = new GitLabStorageProvider(baseConfig, fetchMock)
    const res = await provider.commitBatch({
      token: 'token-abc',
      commitMessage: 'batch test',
      actions: [
        {
          action: 'update',
          filePath: 'notes.json',
          content: '{"ok":true}',
          lastCommitId: 'prev-sha',
        },
        {
          action: 'create',
          filePath: 'data/sub.json',
          content: '[]',
        },
      ],
    })

    expect(res.revision).toBe('commit-sha-123')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const [url, init] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0] as [string, RequestInit]
    expect(url).toBe(
      'https://gitlab.com/api/v4/projects/example-user%2Ffragmenta-data/repository/commits',
    )
    expect(init.method).toBe('POST')

    const parsedBody = JSON.parse(init.body as string) as {
      branch: string
      commit_message: string
      actions: Array<{
        action: string
        file_path: string
        content?: string
        encoding?: string
        last_commit_id?: string
      }>
    }
    expect(parsedBody.branch).toBe('main')
    expect(parsedBody.actions).toHaveLength(2)
    expect(parsedBody.actions[0].last_commit_id).toBe('prev-sha')
    expect(decodeUtf8Base64(parsedBody.actions[0].content!)).toBe('{"ok":true}')
  })

  it('commitBatch が競合エラー (409 / 400 last_commit_id) 時に RemoteConflictError を送出する', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response('last_commit_id mismatch', { status: 400 })
    }) as unknown as typeof fetch

    const provider = new GitLabStorageProvider(baseConfig, fetchMock)
    await expect(
      provider.commitBatch({
        token: 'token-abc',
        actions: [{ action: 'update', filePath: 'notes.json', content: '[]' }],
      }),
    ).rejects.toBeInstanceOf(RemoteConflictError)
  })

  it('未認証時の 404 でプロジェクト自体が非公開（404/403）なら Private 案内エラーを送出し、Public 空リポジトリ（200）と区別する', async () => {
    const privateFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))

    const privateProvider = new GitLabStorageProvider(baseConfig, privateFetch)
    const privateErr = await privateProvider
      .pullRawFile({ filePath: 'workspaces.json', token: null })
      .catch((e: unknown) => e)
    expect(privateErr).toBeInstanceOf(RemoteAuthError)
    expect((privateErr as Error).message).toMatch(/private or inaccessible/i)

    const emptyPublicFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 1, visibility: 'public' }), {
          status: 200,
        }),
      )

    const publicProvider = new GitLabStorageProvider(
      baseConfig,
      emptyPublicFetch,
    )
    const emptyRes = await publicProvider.pullRawFile({
      filePath: 'workspaces.json',
      token: null,
    })
    expect(emptyRes.exists).toBe(false)

    const authedFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
    const authedProvider = new GitLabStorageProvider(baseConfig, authedFetch)
    const authedRes = await authedProvider.pullRawFile({
      filePath: 'workspaces.json',
      token: 'oauth-token',
    })
    expect(authedRes.exists).toBe(false)
    expect(authedFetch).toHaveBeenCalledTimes(1)
  })

  it('外部エラーレスポンスから安全な短い識別子のみ抽出し、HTML・制御文字・長文を露出しない', async () => {
    // 長大な HTML エラーページは内容を露出しない
    const htmlBody = `<!DOCTYPE html><html><head><title>502 Bad Gateway</title></head><body>${'SecretInternalInfo '.repeat(50)}</body></html>`
    expect(sanitizeRemoteErrorDetail(htmlBody)).toBeNull()
    expect(
      formatRemoteApiErrorMessage('Failed to fetch from remote', 502, htmlBody),
    ).toBe('Failed to fetch from remote (502)')

    // S3 XML からは <Code> のみを抽出し、機密やタグを含めない
    const s3Xml =
      '<?xml version="1.0" encoding="UTF-8"?><Error><Code>AccessDenied</Code><Message>Secret bucket detail</Message></Error>'
    expect(
      formatRemoteApiErrorMessage('Failed to save to remote', 403, s3Xml),
    ).toBe('Failed to save to remote (403: AccessDenied)')

    // JSON からは制御文字除去・最大長制限付きで error / message を抽出する
    const longMsg = 'Invalid\x00\n\t<b>token</b> ' + 'x'.repeat(200)
    const jsonBody = JSON.stringify({
      error: 'invalid_grant',
      message: longMsg,
      secret_debug_trace: 'SHOULD_NOT_APPEAR',
    })
    const formattedJson = formatRemoteApiErrorMessage(
      'Failed to obtain OAuth token',
      400,
      jsonBody,
    )
    expect(formattedJson).toContain(
      'Failed to obtain OAuth token (400: invalid_grant:',
    )
    expect(formattedJson).not.toContain('SHOULD_NOT_APPEAR')
    expect(formattedJson).not.toContain('\x00')
    expect(formattedJson).not.toContain('<b>')
    expect(formattedJson.length).toBeLessThan(180)

    // 非構造化プレーンテキスト（プロキシ応答等）も生文を露出しない
    expect(
      formatRemoteApiErrorMessage(
        'Failed to fetch from remote',
        500,
        'Authorization: Bearer secret-token-value stack trace...',
      ),
    ).toBe('Failed to fetch from remote (500)')

    // GitLabStorageProvider 実行時にも HTML エラー本文を露出しない
    const htmlFetch = vi.fn(
      async () => new Response(htmlBody, { status: 502 }),
    ) as unknown as typeof fetch
    const provider = new GitLabStorageProvider(baseConfig, htmlFetch)
    const err = await provider
      .pullRawFile({ filePath: 'notes.json', token: 'tok' })
      .catch((e: unknown) => e)
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toBe('Failed to fetch from remote (502)')
    expect(resolveLocalizedErrorMessage(err, 'ja')).toBe(
      'リモート取得に失敗しました (502)',
    )

    const conflictErr = new RemoteConflictError()
    expect(resolveLocalizedErrorMessage(conflictErr, 'en')).toBe(
      'Remote data was updated by another change',
    )
    expect(resolveLocalizedErrorMessage(conflictErr, 'ja')).toBe(
      '別の変更によりリモートデータが更新されています',
    )
  })

  it('共通ヘルパー（decodeBase64Bytes / Content-Type / partitionNonAtomicActions / buildRemotePullResult）が境界条件を処理する', () => {
    // 改行・空白を含む Base64
    const rawText = 'abc'
    const b64 = `YW\nJj\t `
    expect(new TextDecoder().decode(decodeBase64Bytes(b64))).toBe(rawText)

    expect(getContentTypeForPath('notes.JSON')).toBe(
      'application/json; charset=utf-8',
    )
    expect(getContentTypeForPath('img.webp')).toBe('image/webp')
    expect(getContentTypeForPath('img.png')).toBe('image/png')
    expect(getContentTypeForPath('img.jpg')).toBe('image/jpeg')
    expect(getContentTypeForPath('img.JPEG')).toBe('image/jpeg')
    expect(getContentTypeForPath('img.gif')).toBe('image/gif')
    expect(getContentTypeForPath('file.bin')).toBe('application/octet-stream')

    const partitioned = partitionNonAtomicActions(
      [
        { action: 'create', filePath: 'images/a.png', content: 'x' },
        { action: 'update', filePath: 'notes.json', content: '[]' },
        { action: 'delete', filePath: 'images/old.png' },
      ],
      'S3',
    )
    expect(partitioned.assetWrites).toHaveLength(1)
    expect(partitioned.jsonWrites).toHaveLength(1)
    expect(partitioned.deletes).toHaveLength(1)

    expect(() =>
      partitionNonAtomicActions(
        [{ action: 'move', filePath: 'b.json', previousPath: 'a.json' }],
        { en: 'S3', ja: 'S3互換ストレージ' },
      ),
    ).toThrow(/does not support the move action/)

    // buildRemotePullResult の各分岐
    expect(
      buildRemotePullResult({
        content: '',
        revision: 'r1',
        etag: 'e1',
        notModified: true,
        exists: true,
      }),
    ).toEqual({
      notes: [],
      revision: null,
      etag: 'e1',
      notModified: true,
    })

    expect(
      buildRemotePullResult({
        content: '   ',
        revision: 'r1',
        etag: 'e1',
        notModified: false,
        exists: true,
      }),
    ).toEqual({
      notes: [],
      revision: 'r1',
      etag: 'e1',
      notModified: false,
    })

    const noteItem = {
      id: 'n1',
      user_id: 'u1',
      next_note_ids: [],
      content: 'hello',
      color: 'default',
      is_pinned: false,
      tags: [],
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    }
    const arrayResult = buildRemotePullResult({
      content: JSON.stringify([noteItem]),
      revision: 'r2',
      etag: 'e2',
      notModified: false,
      exists: true,
    })
    expect(arrayResult.notes).toHaveLength(1)
    expect(arrayResult.decks).toBeUndefined()

    const objectResult = buildRemotePullResult({
      content: JSON.stringify({
        notes: [noteItem],
        workspace: { id: 'ws-1', name: 'WS', icon: 'guide' },
      }),
      revision: 'r3',
      etag: 'e3',
      notModified: false,
      exists: true,
    })
    expect(objectResult.workspace?.name).toBe('WS')
    expect(objectResult.decks).toEqual([])

    const objectNoWs = buildRemotePullResult({
      content: JSON.stringify({ notes: [noteItem] }),
      revision: 'r4',
      etag: 'e4',
      notModified: false,
      exists: true,
    })
    expect(objectNoWs.workspace).toBeUndefined()
    expect(objectNoWs.decks).toEqual([])

    // 不正な image_id は配列形式・オブジェクト形式のいずれでも拒否する
    expect(() =>
      buildRemotePullResult({
        content: JSON.stringify([{ ...noteItem, image_id: '../evil' }]),
        revision: 'r5',
        etag: 'e5',
        notModified: false,
        exists: true,
      }),
    ).toThrow(/Invalid image ID format/)
    expect(() =>
      buildRemotePullResult({
        content: JSON.stringify({
          version: 3,
          notes: [{ ...noteItem, image_id: 'a\\b' }],
        }),
        revision: 'r6',
        etag: 'e6',
        notModified: false,
        exists: true,
      }),
    ).toThrow(/Invalid image ID format/)
  })

  it('エラークラス・サニタイズ・buildRemoteApiError の各分岐が正しく動作する', async () => {
    const authDefault = new RemoteAuthError()
    expect(resolveLocalizedErrorMessage(authDefault, 'ja')).toContain(
      '認証エラー',
    )
    const authStr = new RemoteAuthError('custom auth')
    expect(authStr.localizedText).toEqual({
      en: 'custom auth',
      ja: 'custom auth',
    })

    const partial = new RemotePartialSyncError('partial failure', 'rev-1', 'e1')
    expect(partial.updatedRevision).toBe('rev-1')
    expect(partial.updatedEtag).toBe('e1')
    expect(partial.name).toBe('RemotePartialSyncError')

    expect(sanitizeErrorTextFragment('<b>  </b>\n\t')).toBeNull()
    expect(sanitizeErrorTextFragment('ok', 10)).toBe('ok')
    expect(sanitizeErrorTextFragment('abcdef', 3)).toBe('abc...')

    expect(sanitizeRemoteErrorDetail('   ')).toBeNull()
    expect(sanitizeRemoteErrorDetail('<html>error</html>')).toBeNull()
    expect(sanitizeRemoteErrorDetail('{broken json')).toBeNull()
    expect(sanitizeRemoteErrorDetail('[1,2,3]')).toBeNull()
    expect(
      sanitizeRemoteErrorDetail(
        JSON.stringify({
          error: 'dup',
          code: 'dup',
          error_description: 'second',
          message: 'third',
        }),
      ),
    ).toBe('dup: second')
    expect(
      sanitizeRemoteErrorDetail('<Error><Message>no code</Message></Error>'),
    ).toBeNull()
    expect(
      sanitizeRemoteErrorDetail(
        '<s3:Error><s3:Code>NoSuchKey</s3:Code></s3:Error>',
      ),
    ).toBe('NoSuchKey')

    expect(formatRemoteApiErrorMessage('Failed', 500)).toBe('Failed (500)')

    const failingRes = {
      status: 503,
      text: () => Promise.reject(new Error('stream broken')),
    } as unknown as Response
    const apiErr = await buildRemoteApiError('Fetch failed', failingRes)
    expect(apiErr).toBeInstanceOf(RemoteApiError)
    expect(apiErr.status).toBe(503)
    expect(apiErr.message).toBe('Fetch failed (503)')
  })

  it('pullBinaryFile が projectId 未設定・404・401/403・5xx・成功を処理する', async () => {
    const noProject = new GitLabStorageProvider(
      { ...baseConfig, projectId: '' },
      vi.fn() as unknown as typeof fetch,
    )
    expect(
      await noProject.pullBinaryFile({ filePath: 'images/a.png' }),
    ).toBeNull()

    const fetch404 = vi.fn(async () => new Response(null, { status: 404 }))
    const p404 = new GitLabStorageProvider(baseConfig, fetch404)
    expect(
      await p404.pullBinaryFile({ filePath: 'images/a.png', token: 'tok' }),
    ).toBeNull()

    const fetch401 = vi.fn(async () => new Response(null, { status: 401 }))
    const p401 = new GitLabStorageProvider(baseConfig, fetch401)
    await expect(
      p401.pullBinaryFile({ filePath: 'images/a.png' }),
    ).rejects.toBeInstanceOf(RemoteAuthError)

    const fetch500 = vi.fn(async () => new Response(null, { status: 500 }))
    const p500 = new GitLabStorageProvider(baseConfig, fetch500)
    await expect(
      p500.pullBinaryFile({ filePath: 'images/a.png' }),
    ).rejects.toThrow(/500/)

    const fetchOk = vi.fn(
      async () =>
        new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        }),
    )
    const pOk = new GitLabStorageProvider(baseConfig, fetchOk)
    const blob = await pOk.pullBinaryFile({
      filePath: 'images/a.png',
      token: 'tok',
    })
    expect(blob).toBeInstanceOf(Blob)
    expect(blob?.size).toBe(3)
  })

  it('pullRawFile / pull が 304・401/403・404（通信失敗）・429・base64/text・revision フォールバックを処理する', async () => {
    const noProject = new GitLabStorageProvider(
      { ...baseConfig, projectId: '' },
      vi.fn() as unknown as typeof fetch,
    )
    await expect(
      noProject.pullRawFile({ filePath: 'notes.json' }),
    ).rejects.toThrow(/project ID is not configured/i)

    // 304 Not Modified
    const fetch304 = vi.fn(async () => new Response(null, { status: 304 }))
    const p304 = new GitLabStorageProvider(baseConfig, fetch304)
    const res304 = await p304.pull({ ifNoneMatch: '"etag-1"', token: 'tok' })
    expect(res304.notModified).toBe(true)
    expect(res304.etag).toBe('"etag-1"')

    // 未認証 401 / 認証済み 403
    const p401 = new GitLabStorageProvider(
      baseConfig,
      vi.fn(async () => new Response(null, { status: 401 })),
    )
    await expect(
      p401.pullRawFile({ filePath: 'notes.json', token: null }),
    ).rejects.toThrow(/private or inaccessible/i)

    const p403 = new GitLabStorageProvider(
      baseConfig,
      vi.fn(async () => new Response(null, { status: 403 })),
    )
    await expect(
      p403.pullRawFile({ filePath: 'notes.json', token: 'tok' }),
    ).rejects.toThrow(/Missing permission/)

    // 未認証 404 でプロジェクト確認 fetch が例外を投げた場合は exists: false で返す
    const fetch404Err = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockRejectedValueOnce(new Error('network down'))
    const p404Err = new GitLabStorageProvider(baseConfig, fetch404Err)
    const r404 = await p404Err.pullRawFile({ filePath: 'notes.json' })
    expect(r404.exists).toBe(false)

    // 429 Too Many Requests
    const p429 = new GitLabStorageProvider(
      baseConfig,
      vi.fn(
        async () =>
          new Response(JSON.stringify({ message: 'rate limited' }), {
            status: 429,
          }),
      ),
    )
    await expect(
      p429.pullRawFile({ filePath: 'notes.json', token: 'tok' }),
    ).rejects.toThrow(/429: rate limited/)

    // 200 text encoding + commit_id / ETag フォールバック
    const pText = new GitLabStorageProvider(
      baseConfig,
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              file_name: 'notes.json',
              file_path: 'notes.json',
              content: '[]',
              encoding: 'text',
              commit_id: 'cid-1',
            }),
            { status: 200 },
          ),
      ),
    )
    const rText = await pText.pullRawFile({ filePath: 'notes.json' })
    expect(rText.content).toBe('[]')
    expect(rText.revision).toBe('cid-1')
    expect(rText.etag).toBe('cid-1')

    // 200 base64 + ETag のみ
    const pB64 = new GitLabStorageProvider(
      baseConfig,
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              file_name: 'notes.json',
              file_path: 'notes.json',
              content: encodeUtf8Base64('[]'),
              encoding: 'base64',
            }),
            { status: 200, headers: { ETag: '"e-only"' } },
          ),
      ),
    )
    const rB64 = await pB64.pull({ filePath: 'custom/notes.json' })
    expect(rB64.revision).toBe('"e-only"')
    expect(rB64.etag).toBe('"e-only"')
  })

  it('commitBatch が空アクション・base64/move/delete・401/403・409・一般400・5xx を処理する', async () => {
    const noProject = new GitLabStorageProvider(
      { ...baseConfig, projectId: '' },
      vi.fn() as unknown as typeof fetch,
    )
    await expect(
      noProject.commitBatch({ token: 'tok', actions: [] }),
    ).rejects.toThrow(/project ID is not configured/i)

    const emptyFetch = vi.fn()
    const pEmpty = new GitLabStorageProvider(baseConfig, emptyFetch)
    expect(await pEmpty.commitBatch({ token: 'tok', actions: [] })).toEqual({
      revision: null,
      etag: null,
    })
    expect(emptyFetch).not.toHaveBeenCalled()

    // move / delete / base64 create + id なしレスポンス
    const okFetch = vi.fn(async () => new Response('{}', { status: 201 }))
    const pOk = new GitLabStorageProvider(baseConfig, okFetch)
    const okRes = await pOk.commitBatch({
      token: 'tok',
      actions: [
        {
          action: 'create',
          filePath: 'images/a.png',
          encoding: 'base64',
          content: 'AQID',
        },
        {
          action: 'move',
          filePath: 'b.json',
          previousPath: 'a.json',
          lastCommitId: 'sha-1',
        },
        {
          action: 'delete',
          filePath: 'c.json',
          lastCommitId: 'sha-2',
        },
      ],
    })
    expect(okRes).toEqual({ revision: null, etag: null })

    // 403 -> RemoteAuthError
    const p403 = new GitLabStorageProvider(
      baseConfig,
      vi.fn(async () => new Response(null, { status: 403 })),
    )
    await expect(
      p403.commitBatch({
        token: 'tok',
        actions: [{ action: 'delete', filePath: 'a.json' }],
      }),
    ).rejects.toBeInstanceOf(RemoteAuthError)

    // 409 -> RemoteConflictError
    const p409 = new GitLabStorageProvider(
      baseConfig,
      vi.fn(async () => new Response(null, { status: 409 })),
    )
    await expect(
      p409.commitBatch({
        token: 'tok',
        actions: [{ action: 'delete', filePath: 'a.json' }],
      }),
    ).rejects.toBeInstanceOf(RemoteConflictError)

    // 400 (競合ではない一般エラー) -> RemoteApiError
    const p400 = new GitLabStorageProvider(
      baseConfig,
      vi.fn(
        async () =>
          new Response(JSON.stringify({ message: 'bad payload' }), {
            status: 400,
          }),
      ),
    )
    await expect(
      p400.commitBatch({
        token: 'tok',
        actions: [{ action: 'delete', filePath: 'a.json' }],
      }),
    ).rejects.toThrow(/400: bad payload/)
  })
})
