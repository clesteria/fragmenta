import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAuthClient } from './authClient'
import {
  getByosSnapshotKey,
  getDefaultByosConfig,
  getStorageProviderMeta,
  getWorkspaceSyncFilePath,
  isS3AutoSyncEligible,
  isShareLinkEnabled,
  loadByosConfig,
  resolvePublicWorkspaceEnvConfig,
  resolveWorkspaceByosConfig,
  saveByosConfig,
  validateByosUrl,
  validateS3BucketName,
} from './config'
import { createRemoteStorageProvider } from './providerFactory'
import { GitLabStorageProvider } from './remoteStorage'
import { S3StorageProvider } from './s3Storage'

function installMockLocalStorage() {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    clear: () => {
      store.clear()
    },
  })
  return store
}

describe('byos config & providerFactory', () => {
  beforeEach(() => {
    installMockLocalStorage()
  })

  it('旧形式（provider なし・mode="byos"）の localStorage 設定を gitlab / remote へフォールバック移行できる', () => {
    localStorage.setItem(
      'fragmenta_byos_config_v1',
      JSON.stringify({
        mode: 'byos',
        gitlabUrl: 'https://gitlab.example.com/',
        projectId: 'user/notes',
        branch: 'main',
        filePath: 'notes.json',
        clientId: 'cid-1',
      }),
    )

    const loaded = loadByosConfig()
    expect(loaded.mode).toBe('remote')
    expect(loaded.provider).toBe('gitlab')
    expect(loaded.gitlabUrl).toBe('https://gitlab.example.com')
    expect(getByosSnapshotKey(loaded)).toBe(
      'gitlab:https://gitlab.example.com:user/notes:main:notes.json',
    )

    const provider = createRemoteStorageProvider(loaded)
    expect(provider.providerType).toBe('gitlab')
    expect(getStorageProviderMeta(loaded.provider).label).toBe('GitLab')
  })

  it('S3 互換設定の正規化・スナップショットキー・認証セッションが動作する', () => {
    const saved = saveByosConfig({
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 's3',
      s3Endpoint: 'https://example.r2.cloudflarestorage.com/',
      s3Region: 'auto',
      s3Bucket: 'my-bucket',
      s3PublicUrl: 'https://pub-example.r2.dev/',
      s3AccessKeyId: 'AKIAEXAMPLE',
      s3SecretAccessKey: 'secret-example',
    })

    expect(saved.s3Endpoint).toBe('https://example.r2.cloudflarestorage.com')
    expect(saved.s3PublicUrl).toBe('https://pub-example.r2.dev')
    expect(getByosSnapshotKey(saved, 'ws-1/notes.json')).toBe(
      's3:https://example.r2.cloudflarestorage.com:my-bucket:ws-1/notes.json',
    )

    const provider = createRemoteStorageProvider(saved)
    expect(provider.providerType).toBe('s3')

    const authClient = createAuthClient('s3')
    expect(authClient.method).toBe('sigv4')
    expect(authClient.loadSession()?.access_token).toBe('s3-sigv4')

    authClient.clearSession()
    expect(authClient.loadSession()).toBeNull()
  })

  it('旧設定に廃止済み・未対応の provider が残っている場合は local モードと gitlab へ安全にフォールバックする', () => {
    for (const unsupported of ['webdav', 'unknown-provider']) {
      localStorage.setItem(
        'fragmenta_byos_config_v1',
        JSON.stringify({
          mode: 'remote',
          provider: unsupported,
        }),
      )
      const loaded = loadByosConfig()
      expect(loaded.mode).toBe('local')
      expect(loaded.provider).toBe('gitlab')
    }
  })

  it('新環境変数名 (VITE_STORAGE_* / VITE_GITLAB_* / VITE_S3_*) から初期値を読み込める', () => {
    vi.stubEnv('VITE_STORAGE_MODE', 'remote')
    vi.stubEnv('VITE_STORAGE_PROVIDER', 's3')
    vi.stubEnv('VITE_GITLAB_URL', 'https://gitlab.example.net')
    vi.stubEnv('VITE_GITLAB_PROJECT_ID', 'org/repo')
    vi.stubEnv('VITE_GITLAB_BRANCH', 'develop')
    vi.stubEnv('VITE_GITLAB_CLIENT_ID', 'cid-env')
    vi.stubEnv('VITE_S3_ENDPOINT', 'https://r2.example.net')
    vi.stubEnv('VITE_S3_REGION', 'us-east-1')
    vi.stubEnv('VITE_S3_BUCKET', 'env-bucket')
    vi.stubEnv('VITE_S3_FORCE_PATH_STYLE', 'false')
    vi.stubEnv('VITE_S3_PUBLIC_URL', 'https://pub.example.net/')

    const defaults = getDefaultByosConfig()
    expect(defaults.mode).toBe('remote')
    expect(defaults.provider).toBe('s3')
    expect(defaults.gitlabUrl).toBe('https://gitlab.example.net')
    expect(defaults.projectId).toBe('org/repo')
    expect(defaults.branch).toBe('develop')
    expect(defaults.clientId).toBe('cid-env')
    expect(defaults.s3Endpoint).toBe('https://r2.example.net')
    expect(defaults.s3Region).toBe('us-east-1')
    expect(defaults.s3Bucket).toBe('env-bucket')
    expect(defaults.s3ForcePathStyle).toBe(false)
    expect(defaults.s3PublicUrl).toBe('https://pub.example.net')

    vi.unstubAllEnvs()
  })

  it('validateByosUrl は https: と localhost 系 http: を許可し、他の http:・危険スキーム・不正文字列を拒否する', () => {
    expect(validateByosUrl('https://gitlab.example.com/')).toBe(
      'https://gitlab.example.com',
    )
    expect(validateByosUrl('http://localhost:8080/')).toBe(
      'http://localhost:8080',
    )
    expect(validateByosUrl('http://127.0.0.1:9000')).toBe(
      'http://127.0.0.1:9000',
    )
    expect(validateByosUrl('http://[::1]:8080/')).toBe('http://[::1]:8080')

    expect(() => validateByosUrl('http://gitlab.example.com')).toThrow()
    expect(() => validateByosUrl('http://192.168.1.10:9000')).toThrow()
    expect(() => validateByosUrl('javascript:alert(1)')).toThrow()
    expect(() => validateByosUrl('data:text/html,<script>')).toThrow()
    expect(() => validateByosUrl('file:///etc/passwd')).toThrow()
    expect(() => validateByosUrl('not a url')).toThrow()
  })

  it('saveByosConfig は不正な URL スキームを拒否して localStorage へ保存しない', () => {
    const base = getDefaultByosConfig()
    expect(() =>
      saveByosConfig({ ...base, gitlabUrl: 'javascript:alert(1)' }),
    ).toThrow()
    expect(() =>
      saveByosConfig({ ...base, s3Endpoint: 'http://s3.example.com' }),
    ).toThrow()
    expect(() =>
      saveByosConfig({ ...base, s3PublicUrl: 'http://192.168.0.5:8080' }),
    ).toThrow()
    expect(localStorage.getItem('fragmenta_byos_config_v1')).toBeNull()
  })

  it('loadByosConfig は localStorage に改ざんされた不正 URL があっても安全な既定値へフォールバックする', () => {
    localStorage.setItem(
      'fragmenta_byos_config_v1',
      JSON.stringify({
        mode: 'remote',
        provider: 's3',
        gitlabUrl: 'javascript:alert(1)',
        s3Endpoint: 'http://evil.example.com',
        s3PublicUrl: 'data:text/plain,evil',
      }),
    )

    const loaded = loadByosConfig()
    expect(loaded.gitlabUrl).toBe('https://gitlab.com')
    expect(loaded.s3Endpoint).toBe('')
    expect(loaded.s3PublicUrl).toBe('')
  })

  it('各ストレージプロバイダは実行時にも不正な URL スキームでのリクエスト生成を拒否する', async () => {
    const base = getDefaultByosConfig()
    const mockFetch = vi.fn()

    const gitlab = new GitLabStorageProvider(
      {
        ...base,
        mode: 'remote',
        provider: 'gitlab',
        gitlabUrl: 'http://evil.example',
        projectId: 'a/b',
      },
      mockFetch as unknown as typeof fetch,
    )
    await expect(
      gitlab.pullRawFile({ filePath: 'notes.json' }),
    ).rejects.toThrow()

    const s3 = new S3StorageProvider(
      {
        ...base,
        mode: 'remote',
        provider: 's3',
        s3Endpoint: 'http://evil.example',
        s3Bucket: 'bucket',
      },
      mockFetch as unknown as typeof fetch,
    )
    await expect(s3.pullRawFile({ filePath: 'notes.json' })).rejects.toThrow()

    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('isShareLinkEnabled は VITE_ENABLE_SHARE_LINK === "true" のときのみ true を返す', () => {
    expect(isShareLinkEnabled({})).toBe(false)
    expect(isShareLinkEnabled({ VITE_ENABLE_SHARE_LINK: 'false' })).toBe(false)
    expect(isShareLinkEnabled({ VITE_ENABLE_SHARE_LINK: '1' })).toBe(false)
    expect(isShareLinkEnabled({ VITE_ENABLE_SHARE_LINK: 'true' })).toBe(true)
    expect(isShareLinkEnabled({ VITE_ENABLE_SHARE_LINK: ' TRUE ' })).toBe(true)
  })

  it('isS3AutoSyncEligible は S3 プロバイダかつ書き込み認証情報ありのときのみ true を返す', () => {
    const base = getDefaultByosConfig()
    expect(
      isS3AutoSyncEligible({
        ...base,
        mode: 'remote',
        provider: 's3',
        s3AccessKeyId: 'AKIAEXAMPLE',
        s3SecretAccessKey: 'secret',
      }),
    ).toBe(true)

    expect(
      isS3AutoSyncEligible({
        ...base,
        mode: 'remote',
        provider: 's3',
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
        s3PublicUrl: 'https://pub.example.com',
      }),
    ).toBe(false)

    expect(
      isS3AutoSyncEligible({
        ...base,
        mode: 'remote',
        provider: 'gitlab',
      }),
    ).toBe(false)

    expect(
      isS3AutoSyncEligible({
        ...base,
        mode: 'local',
        provider: 's3',
        s3AccessKeyId: 'AKIAEXAMPLE',
        s3SecretAccessKey: 'secret',
      }),
    ).toBe(false)
  })

  it('resolvePublicWorkspaceEnvConfig は公開モード未指定・有効設定・設定不備を正しく判定する', () => {
    expect(resolvePublicWorkspaceEnvConfig({})).toEqual({
      isConfigured: false,
      config: null,
      workspaceId: 'default',
      workspacesEnabled: true,
      warning: null,
    })

    expect(
      resolvePublicWorkspaceEnvConfig({
        VITE_ENABLE_WORKSPACES: 'false',
      }).workspacesEnabled,
    ).toBe(true)

    const validGitLab = resolvePublicWorkspaceEnvConfig({
      VITE_STORAGE_MODE: 'remote',
      VITE_STORAGE_PROVIDER: 'gitlab',
      VITE_PUBLIC_WORKSPACE_ID: 'pubws',
      VITE_GITLAB_URL: 'https://gitlab.example.com/',
      VITE_GITLAB_PROJECT_ID: 'team/notes',
      VITE_GITLAB_BRANCH: 'main',
      VITE_GITLAB_CLIENT_ID: 'cid-1',
    })
    expect(validGitLab.isConfigured).toBe(true)
    expect(validGitLab.warning).toBeNull()
    expect(validGitLab.workspaceId).toBe('pubws')
    expect(validGitLab.workspacesEnabled).toBe(true)
    expect(validGitLab.config?.mode).toBe('remote')
    expect(validGitLab.config?.gitlabUrl).toBe('https://gitlab.example.com')

    const disabledWorkspacesPublic = resolvePublicWorkspaceEnvConfig({
      VITE_STORAGE_MODE: 'remote',
      VITE_STORAGE_PROVIDER: 'gitlab',
      VITE_PUBLIC_WORKSPACE_ID: 'pubws',
      VITE_GITLAB_PROJECT_ID: 'team/notes',
      VITE_ENABLE_WORKSPACES: 'false',
    })
    expect(disabledWorkspacesPublic.config).not.toBeNull()
    expect(disabledWorkspacesPublic.workspacesEnabled).toBe(false)

    const missingProjectId = resolvePublicWorkspaceEnvConfig({
      VITE_STORAGE_MODE: 'remote',
      VITE_STORAGE_PROVIDER: 'gitlab',
      VITE_ENABLE_WORKSPACES: 'false',
    })
    expect(missingProjectId.isConfigured).toBe(true)
    expect(missingProjectId.config).toBeNull()
    expect(missingProjectId.workspacesEnabled).toBe(true)
    expect(missingProjectId.warning).not.toBeNull()

    const invalidUrl = resolvePublicWorkspaceEnvConfig({
      VITE_STORAGE_MODE: 'remote',
      VITE_STORAGE_PROVIDER: 'gitlab',
      VITE_GITLAB_URL: 'http://insecure.example.com',
      VITE_GITLAB_PROJECT_ID: 'team/notes',
    })
    expect(invalidUrl.isConfigured).toBe(true)
    expect(invalidUrl.config).toBeNull()
    expect(invalidUrl.warning).not.toBeNull()

    const incompleteS3 = resolvePublicWorkspaceEnvConfig({
      VITE_STORAGE_MODE: 'remote',
      VITE_STORAGE_PROVIDER: 's3',
      VITE_S3_ENDPOINT: 'https://s3.example.com',
    })
    expect(incompleteS3.isConfigured).toBe(true)
    expect(incompleteS3.config).toBeNull()
    expect(incompleteS3.warning).not.toBeNull()
  })

  it('resolveWorkspaceByosConfig と getWorkspaceSyncFilePath はワークスペース設定を解決する', () => {
    const localResolved = resolveWorkspaceByosConfig({})
    expect(localResolved.mode).toBe('local')

    const remoteWs = {
      id: 'ws-1',
      syncFilePath: 'ws-1/notes.json',
      byosConfig: {
        ...getDefaultByosConfig(),
        mode: 'remote' as const,
      },
    }
    expect(resolveWorkspaceByosConfig(remoteWs).mode).toBe('remote')
    expect(getWorkspaceSyncFilePath(remoteWs)).toBe('ws-1/notes.json')
    expect(getWorkspaceSyncFilePath({ syncFilePath: 'ws-2/notes.json' })).toBe(
      'ws-2/notes.json',
    )
  })

  it('validateS3BucketName は AWS S3 準拠のバケット名のみ許可し、allowEmpty と不正形式を正しく判定する', () => {
    expect(validateS3BucketName('abc')).toBe('abc')
    expect(validateS3BucketName('  my.bucket-123  ')).toBe('my.bucket-123')
    expect(validateS3BucketName('a'.repeat(63))).toBe('a'.repeat(63))
    expect(validateS3BucketName('', { allowEmpty: true })).toBe('')
    expect(validateS3BucketName('   ', { allowEmpty: true })).toBe('')
    expect(() => validateS3BucketName('')).toThrow(/Please enter/)

    for (const badBucket of [
      'ab', // 短すぎ
      'a'.repeat(64), // 長すぎ
      'My-Bucket', // 大文字
      '-leading-hyphen',
      'trailing-hyphen-',
      '.leading-dot',
      'trailing-dot.',
      'double..dot',
      '192.168.1.1', // IPv4
      'bad/bucket',
      'bad\\bucket',
      'bad@bucket',
      'bad:bucket',
      'bad?bucket',
      'bad#bucket',
      'bad bucket',
      'bad\x00bucket',
    ]) {
      expect(() => validateS3BucketName(badBucket)).toThrow(
        /Invalid S3 bucket name format/,
      )
    }
  })

  it('saveByosConfig・loadByosConfig・getDefaultByosConfig・resolvePublicWorkspaceEnvConfig で s3Bucket 検証が機能する', () => {
    const base = getDefaultByosConfig()

    // s3PublicUrl のみの読み取り専用構成および GitLab 選択時の空 s3Bucket は許容
    expect(() =>
      saveByosConfig({
        ...base,
        mode: 'remote',
        provider: 's3',
        s3Endpoint: '',
        s3Bucket: '',
        s3PublicUrl: 'https://pub.example.com',
      }),
    ).not.toThrow()
    expect(() =>
      saveByosConfig({
        ...base,
        mode: 'remote',
        provider: 'gitlab',
        s3Bucket: '',
      }),
    ).not.toThrow()

    // s3ForcePathStyle の値にかかわらず保存時に不正バケット名を拒否
    for (const forcePathStyle of [true, false]) {
      expect(() =>
        saveByosConfig({
          ...base,
          mode: 'remote',
          provider: 's3',
          s3Endpoint: 'https://s3.example.com',
          s3Bucket: 'Invalid_Bucket',
          s3ForcePathStyle: forcePathStyle,
        }),
      ).toThrow(/Invalid S3 bucket name format/)
    }

    // loadByosConfig では不正な s3Bucket が既定値（空文字）へフォールバック
    localStorage.setItem(
      'fragmenta_byos_config_v1',
      JSON.stringify({
        mode: 'remote',
        provider: 's3',
        s3Endpoint: 'https://s3.example.com',
        s3Bucket: 'bad..bucket',
      }),
    )
    expect(loadByosConfig().s3Bucket).toBe('')

    // getDefaultByosConfig では不正な VITE_S3_BUCKET が空文字へフォールバック
    vi.stubEnv('VITE_S3_BUCKET', '192.168.0.1')
    expect(getDefaultByosConfig().s3Bucket).toBe('')
    vi.unstubAllEnvs()

    // resolvePublicWorkspaceEnvConfig では不正な VITE_S3_BUCKET で config: null + warning
    const invalidEnvBucket = resolvePublicWorkspaceEnvConfig({
      VITE_STORAGE_MODE: 'remote',
      VITE_STORAGE_PROVIDER: 's3',
      VITE_S3_ENDPOINT: 'https://s3.example.com',
      VITE_S3_BUCKET: 'Bad-Bucket',
    })
    expect(invalidEnvBucket.isConfigured).toBe(true)
    expect(invalidEnvBucket.config).toBeNull()
    expect(invalidEnvBucket.warning).not.toBeNull()
    expect(invalidEnvBucket.warning?.en).toContain('VITE_S3_BUCKET')
    expect(invalidEnvBucket.warning?.ja).toContain('VITE_S3_BUCKET')

    // s3PublicUrl のみ・VITE_S3_BUCKET 空の公開設定は引き続き有効
    const publicOnly = resolvePublicWorkspaceEnvConfig({
      VITE_STORAGE_MODE: 'remote',
      VITE_STORAGE_PROVIDER: 's3',
      VITE_S3_PUBLIC_URL: 'https://pub.example.com',
    })
    expect(publicOnly.config).not.toBeNull()
    expect(publicOnly.warning).toBeNull()
  })
})
