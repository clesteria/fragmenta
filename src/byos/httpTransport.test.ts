import { afterEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from './config'
import { resetByosFetch, setByosFetch } from './httpTransport'
import { refreshAccessToken } from './oauthPkce'
import { createRemoteStorageProvider } from './providerFactory'
import { checkRemoteWorkspaceById } from './remoteConnect'
import { RemoteAuthError, RemoteConflictError } from './remoteStorage'

const s3Config: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 's3',
  s3Endpoint: 'https://s3.example.com',
  s3Bucket: 'notes-bucket',
  s3Region: 'ap-northeast-1',
  s3AccessKeyId: 'AKIAIOSFODNN7EXAMPLE',
  s3SecretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  s3ForcePathStyle: true,
}

const gitlabConfig: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 'gitlab',
  gitlabUrl: 'https://gitlab.example.com',
  projectId: 'group/repo',
  branch: 'main',
  clientId: 'client-123',
}

describe('byos/httpTransport', () => {
  afterEach(() => {
    resetByosFetch()
    vi.unstubAllGlobals()
  })

  it('setByosFetch で差し替えたトランスポートを S3StorageProvider が利用し ETag と認証ヘッダを維持する', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({ version: 3, notes: [], decks: [] }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            ETag: '"etag-s3-123"',
          },
        },
      )
    })
    setByosFetch(fetchMock)

    const provider = createRemoteStorageProvider(s3Config)
    const result = await provider.pullRawFile({ filePath: 'ws-1/notes.json' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<
      string,
      string
    >
    expect(headers.Authorization).toMatch(/^AWS4-HMAC-SHA256 /)
    expect(result.exists).toBe(true)
    expect(result.etag).toBe('"etag-s3-123"')
    expect(result.revision).toBe('"etag-s3-123"')
  })

  it('setByosFetch で差し替えたトランスポート経由で S3 の 412 / 403 エラー変換を維持する', async () => {
    const fetch412 = vi.fn<typeof fetch>(
      async () => new Response('Precondition Failed', { status: 412 }),
    )
    setByosFetch(fetch412)

    const s3 = createRemoteStorageProvider(s3Config)
    await expect(
      s3.commitBatch({
        token: 's3-sigv4',
        actions: [
          {
            action: 'update',
            filePath: 'notes.json',
            content: '{}',
            lastCommitId: '"old-etag"',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(RemoteConflictError)

    const fetch403 = vi.fn<typeof fetch>(
      async () => new Response('Forbidden', { status: 403 }),
    )
    setByosFetch(fetch403)

    await expect(
      s3.pullRawFile({ filePath: 'notes.json' }),
    ).rejects.toBeInstanceOf(RemoteAuthError)
  })

  it('setByosFetch で差し替えたトランスポートを GitLabStorageProvider と checkRemoteWorkspaceById が利用する', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      return new Response(null, { status: 304 })
    })
    setByosFetch(fetchMock)

    const gitlab = createRemoteStorageProvider(gitlabConfig)
    const notModified = await gitlab.pullRawFile({
      filePath: 'ws-1/notes.json',
      token: 'tok',
      ifNoneMatch: '"rev-1"',
    })
    expect(notModified.notModified).toBe(true)
    expect(notModified.etag).toBe('"rev-1"')

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          encoding: 'utf8',
          content: JSON.stringify({ version: 3, notes: [], decks: [] }),
          last_commit_id: 'commit-abc',
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            ETag: '"etag-gl-1"',
            'X-Gitlab-Last-Commit-Id': 'commit-abc',
          },
        },
      ),
    )

    const checked = await checkRemoteWorkspaceById(gitlabConfig, 'ws-1', 'tok')
    expect(checked.exists).toBe(true)
    expect(checked.revision).toBe('commit-abc')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('setByosFetch で差し替えたトランスポートを refreshAccessToken が利用する', async () => {
    vi.stubGlobal('window', {
      location: { origin: 'https://app.example.com', pathname: '/' },
    })
    const fetchMock = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          access_token: 'new-access',
          refresh_token: 'new-refresh',
          token_type: 'Bearer',
          expires_in: 3600,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      )
    })
    setByosFetch(fetchMock)

    const refreshed = await refreshAccessToken(gitlabConfig, {
      access_token: 'old-access',
      refresh_token: 'old-refresh',
      token_type: 'Bearer',
      expires_at: 0,
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://gitlab.example.com/oauth/token',
    )
    expect(refreshed.access_token).toBe('new-access')
  })

  it('resetByosFetch で globalThis.fetch に戻る', async () => {
    const customFetch = vi.fn<typeof fetch>()
    const globalFetch = vi.fn<typeof fetch>(
      async () => new Response(null, { status: 304 }),
    )
    vi.stubGlobal('fetch', globalFetch)

    setByosFetch(customFetch)
    resetByosFetch()

    const gitlab = createRemoteStorageProvider(gitlabConfig)
    await gitlab.pullRawFile({
      filePath: 'notes.json',
      token: 'tok',
      ifNoneMatch: '"r1"',
    })

    expect(customFetch).not.toHaveBeenCalled()
    expect(globalFetch).toHaveBeenCalledTimes(1)
  })
})
