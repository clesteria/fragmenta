import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAuthClient } from './authClient'
import {
  canUsePublicSharingTarget,
  detectPublicByosConfigConflict,
  getByosSnapshotKey,
  getDefaultByosConfig,
  getStorageProviderMeta,
  getWorkspaceSyncFilePath,
  isS3AutoSyncEligible,
  loadByosConfig,
  resolvePublicWorkspaceEnvConfig,
  resolveWorkspaceByosConfig,
  saveByosConfig,
  shouldConfirmStorageTargetSwitch,
  validateByosUrl,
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

  it('detectPublicByosConfigConflict はビルド時公開設定と異なる localStorage 設定があるときのみ競合を返す', () => {
    vi.stubEnv('VITE_STORAGE_MODE', 'local')
    saveByosConfig({ ...getDefaultByosConfig(), mode: 'local' })
    expect(detectPublicByosConfigConflict()).toBeNull()

    vi.stubEnv('VITE_STORAGE_MODE', 'remote')
    vi.stubEnv('VITE_STORAGE_PROVIDER', 'gitlab')
    vi.stubEnv('VITE_GITLAB_URL', 'https://gitlab.example.net')
    vi.stubEnv('VITE_GITLAB_PROJECT_ID', 'org/public-notes')
    vi.stubEnv('VITE_GITLAB_BRANCH', 'main')
    vi.stubEnv('VITE_GITLAB_FILE_PATH', 'notes.json')

    // localStorage 未保存時は競合なし
    localStorage.clear()
    expect(detectPublicByosConfigConflict()).toBeNull()

    // 同一ターゲットで clientId のみ追加されている場合は競合なし
    saveByosConfig({
      ...getDefaultByosConfig(),
      clientId: 'owner-client-id',
    })
    expect(detectPublicByosConfigConflict()).toBeNull()

    // local モードが残っている場合は競合あり
    saveByosConfig({
      ...getDefaultByosConfig(),
      mode: 'local',
      projectId: '',
    })
    const localConflict = detectPublicByosConfigConflict()
    expect(localConflict).not.toBeNull()
    expect(localConflict?.buildDefaultConfig.projectId).toBe('org/public-notes')
    expect(localConflict?.storedConfig.mode).toBe('local')

    // 別プロジェクト ID が残っている場合は競合あり
    saveByosConfig({
      ...getDefaultByosConfig(),
      projectId: 'other/repo',
    })
    const diffProjectConflict = detectPublicByosConfigConflict()
    expect(diffProjectConflict).not.toBeNull()
    expect(diffProjectConflict?.storedConfig.projectId).toBe('other/repo')

    // S3 公開設定で別 s3PublicUrl が残っている場合も競合あり
    vi.stubEnv('VITE_STORAGE_PROVIDER', 's3')
    vi.stubEnv('VITE_S3_PUBLIC_URL', 'https://pub-public.r2.dev')
    saveByosConfig({
      ...getDefaultByosConfig(),
      s3PublicUrl: 'https://pub-other.r2.dev',
    })
    const s3Conflict = detectPublicByosConfigConflict()
    expect(s3Conflict).not.toBeNull()
    expect(s3Conflict?.buildDefaultConfig.s3PublicUrl).toBe(
      'https://pub-public.r2.dev',
    )
    expect(s3Conflict?.storedConfig.s3PublicUrl).toBe(
      'https://pub-other.r2.dev',
    )
  })

  it('canUsePublicSharingTarget は公開設定条件とビルド時設定一致を判定する', () => {
    vi.stubEnv('VITE_STORAGE_MODE', 'local')
    const base = getDefaultByosConfig()
    expect(canUsePublicSharingTarget(base)).toBe(false)
    expect(
      canUsePublicSharingTarget({
        ...base,
        mode: 'remote',
        provider: 's3',
        s3PublicUrl: 'https://pub.r2.dev',
      }),
    ).toBe(true)
    expect(
      canUsePublicSharingTarget({
        ...base,
        mode: 'remote',
        provider: 's3',
        s3Endpoint: 'https://s3.example.com',
        s3Bucket: 'private-bucket',
        s3PublicUrl: '',
      }),
    ).toBe(false)

    vi.stubEnv('VITE_STORAGE_MODE', 'remote')
    vi.stubEnv('VITE_STORAGE_PROVIDER', 'gitlab')
    vi.stubEnv('VITE_GITLAB_PROJECT_ID', 'org/pub')
    const buildPublic = getDefaultByosConfig()
    expect(canUsePublicSharingTarget(buildPublic, buildPublic)).toBe(true)
    expect(
      canUsePublicSharingTarget(
        { ...buildPublic, projectId: 'other/repo' },
        buildPublic,
      ),
    ).toBe(false)
  })

  it('shouldConfirmStorageTargetSwitch は未同期変更またはリモート切替時にバックアップ確認を要求する', () => {
    const localCfg = { ...getDefaultByosConfig(), mode: 'local' as const }
    const gitlabCfg = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 'gitlab' as const,
      projectId: 'org/repo-a',
    }
    const gitlabOtherCfg = {
      ...gitlabCfg,
      projectId: 'org/repo-b',
    }
    const s3Cfg = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 's3' as const,
      s3Bucket: 'bucket-a',
    }

    // 未同期変更なし + local -> remote は RemoteMigrationModal に任せるため false
    expect(shouldConfirmStorageTargetSwitch(localCfg, gitlabCfg, false)).toBe(
      false,
    )
    // 未同期変更あり + local -> remote は確認必要
    expect(shouldConfirmStorageTargetSwitch(localCfg, gitlabCfg, true)).toBe(
      true,
    )
    // remote -> local は確認必要
    expect(shouldConfirmStorageTargetSwitch(gitlabCfg, localCfg, false)).toBe(
      true,
    )
    // remote プロバイダ切替 (gitlab -> s3) / 別プロジェクト切替 (repo-a -> repo-b) は確認必要
    expect(shouldConfirmStorageTargetSwitch(gitlabCfg, s3Cfg, false)).toBe(true)
    expect(
      shouldConfirmStorageTargetSwitch(gitlabCfg, gitlabOtherCfg, false),
    ).toBe(true)
    // 同一ターゲット内の clientId 等だけの更新は確認不要
    expect(
      shouldConfirmStorageTargetSwitch(
        gitlabCfg,
        { ...gitlabCfg, clientId: 'new-client' },
        true,
      ),
    ).toBe(false)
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
      VITE_PUBLIC_WORKSPACE_ID: 'pub-ws',
      VITE_GITLAB_URL: 'https://gitlab.example.com/',
      VITE_GITLAB_PROJECT_ID: 'team/notes',
      VITE_GITLAB_BRANCH: 'main',
      VITE_GITLAB_CLIENT_ID: 'cid-1',
    })
    expect(validGitLab.isConfigured).toBe(true)
    expect(validGitLab.warning).toBeNull()
    expect(validGitLab.workspaceId).toBe('pub-ws')
    expect(validGitLab.workspacesEnabled).toBe(true)
    expect(validGitLab.config?.mode).toBe('remote')
    expect(validGitLab.config?.gitlabUrl).toBe('https://gitlab.example.com')

    const disabledWorkspacesPublic = resolvePublicWorkspaceEnvConfig({
      VITE_STORAGE_MODE: 'remote',
      VITE_STORAGE_PROVIDER: 'gitlab',
      VITE_PUBLIC_WORKSPACE_ID: 'pub-ws',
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
})
