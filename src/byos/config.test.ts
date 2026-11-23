import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getByosSnapshotKey,
  getStorageProviderMeta,
  loadByosConfig,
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
})
