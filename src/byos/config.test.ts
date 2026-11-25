import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAuthClient } from './authClient'
import {
  getByosSnapshotKey,
  getDefaultByosConfig,
  getStorageProviderMeta,
  loadByosConfig,
  saveByosConfig,
} from './config'
import { createRemoteStorageProvider } from './providerFactory'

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
      s3Prefix: '/fragmenta/',
      s3PublicUrl: 'https://pub-example.r2.dev/',
      s3AccessKeyId: 'AKIAEXAMPLE',
      s3SecretAccessKey: 'secret-example',
    })

    expect(saved.s3Endpoint).toBe('https://example.r2.cloudflarestorage.com')
    expect(saved.s3Prefix).toBe('fragmenta')
    expect(saved.s3PublicUrl).toBe('https://pub-example.r2.dev')
    expect(getByosSnapshotKey(saved, 'data/ws-1.json')).toBe(
      's3:https://example.r2.cloudflarestorage.com:my-bucket:fragmenta:data/ws-1.json',
    )

    const provider = createRemoteStorageProvider(saved)
    expect(provider.providerType).toBe('s3')

    const authClient = createAuthClient('s3')
    expect(authClient.method).toBe('sigv4')
    expect(authClient.loadSession()?.access_token).toBe('s3-sigv4')

    authClient.clearSession()
    expect(authClient.loadSession()).toBeNull()
  })

  it('WebDAV 設定の正規化・スナップショットキー・認証セッションが動作する', () => {
    const saved = saveByosConfig({
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 'webdav',
      webdavUrl: 'https://cloud.example.com/remote.php/dav/files/user/',
      webdavRootPath: '/fragmenta/',
      webdavAuthType: 'basic',
      webdavUsername: 'alice',
      webdavPassword: 'app-password',
    })

    expect(saved.webdavUrl).toBe(
      'https://cloud.example.com/remote.php/dav/files/user',
    )
    expect(saved.webdavRootPath).toBe('fragmenta')
    expect(getByosSnapshotKey(saved, 'data/ws-1.json')).toBe(
      'webdav:https://cloud.example.com/remote.php/dav/files/user:fragmenta:data/ws-1.json',
    )

    const provider = createRemoteStorageProvider(saved)
    expect(provider.providerType).toBe('webdav')

    const authClient = createAuthClient('webdav')
    expect(authClient.method).toBe('webdav')
    expect(authClient.loadSession()?.access_token).toBe('webdav-credentials')

    authClient.clearSession()
    expect(authClient.loadSession()).toBeNull()
  })

  it('旧設定の webdavAuthType="none" は basic へフォールバックする', () => {
    localStorage.setItem(
      'fragmenta_byos_config_v1',
      JSON.stringify({
        mode: 'byos',
        provider: 'webdav',
        webdavUrl: 'https://cloud.example.com/dav',
        webdavAuthType: 'none',
      }),
    )
    const loaded = loadByosConfig()
    expect(loaded.webdavAuthType).toBe('basic')
  })

  it('新環境変数名 (VITE_STORAGE_* / VITE_GITLAB_* / VITE_S3_* / VITE_WEBDAV_*) から初期値を読み込める', () => {
    vi.stubEnv('VITE_STORAGE_MODE', 'remote')
    vi.stubEnv('VITE_STORAGE_PROVIDER', 's3')
    vi.stubEnv('VITE_GITLAB_URL', 'https://gitlab.example.net')
    vi.stubEnv('VITE_GITLAB_PROJECT_ID', 'org/repo')
    vi.stubEnv('VITE_GITLAB_BRANCH', 'develop')
    vi.stubEnv('VITE_GITLAB_FILE_PATH', 'custom.json')
    vi.stubEnv('VITE_GITLAB_CLIENT_ID', 'cid-env')
    vi.stubEnv('VITE_S3_ENDPOINT', 'https://r2.example.net')
    vi.stubEnv('VITE_S3_REGION', 'us-east-1')
    vi.stubEnv('VITE_S3_BUCKET', 'env-bucket')
    vi.stubEnv('VITE_S3_PREFIX', '/notes/')
    vi.stubEnv('VITE_S3_FORCE_PATH_STYLE', 'false')
    vi.stubEnv('VITE_S3_PUBLIC_URL', 'https://pub.example.net/')
    vi.stubEnv('VITE_WEBDAV_URL', 'https://dav.example.net')
    vi.stubEnv('VITE_WEBDAV_ROOT', '/davroot/')
    vi.stubEnv('VITE_WEBDAV_AUTH_TYPE', 'bearer')

    const defaults = getDefaultByosConfig()
    expect(defaults.mode).toBe('remote')
    expect(defaults.provider).toBe('s3')
    expect(defaults.gitlabUrl).toBe('https://gitlab.example.net')
    expect(defaults.projectId).toBe('org/repo')
    expect(defaults.branch).toBe('develop')
    expect(defaults.filePath).toBe('custom.json')
    expect(defaults.clientId).toBe('cid-env')
    expect(defaults.s3Endpoint).toBe('https://r2.example.net')
    expect(defaults.s3Region).toBe('us-east-1')
    expect(defaults.s3Bucket).toBe('env-bucket')
    expect(defaults.s3Prefix).toBe('notes')
    expect(defaults.s3ForcePathStyle).toBe(false)
    expect(defaults.s3PublicUrl).toBe('https://pub.example.net')
    expect(defaults.webdavUrl).toBe('https://dav.example.net')
    expect(defaults.webdavRootPath).toBe('davroot')
    expect(defaults.webdavAuthType).toBe('bearer')

    vi.unstubAllEnvs()
  })
})
