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

  it('旧形式（provider なし）の localStorage 設定を gitlab へフォールバック移行できる', () => {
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
      mode: 'byos',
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
      mode: 'byos',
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
})
