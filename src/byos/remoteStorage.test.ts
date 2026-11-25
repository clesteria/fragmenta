import { describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from './config'
import {
  GitLabStorageProvider,
  RemoteAuthError,
  RemoteConflictError,
  decodeUtf8Base64,
  encodeUtf8Base64,
} from './remoteStorage'

const baseConfig: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 'gitlab',
  gitlabUrl: 'https://gitlab.com',
  projectId: 'example-user/fragmenta-data',
  branch: 'main',
  filePath: 'notes.json',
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
    expect((privateErr as Error).message).toMatch(/非公開（Private）/)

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
})
