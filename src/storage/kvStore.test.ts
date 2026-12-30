import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  flushKvStore,
  hydrateKvStore,
  isKvStoreHydrated,
  isKvStoreTauriMode,
  kvStore,
  resetKvStoreForTest,
  type KvBackend,
} from './kvStore'

function createMemoryLocalStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key)
    },
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
  }
}

describe('kvStore', () => {
  beforeEach(() => {
    resetKvStoreForTest()
    vi.stubGlobal('localStorage', createMemoryLocalStorage())
  })

  afterEach(() => {
    resetKvStoreForTest()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('Web モードでは localStorage に直接委譲する', () => {
    kvStore.setItem('fragmenta_locale_v1', 'ja')
    expect(localStorage.getItem('fragmenta_locale_v1')).toBe('ja')
    expect(kvStore.getItem('fragmenta_locale_v1')).toBe('ja')
    kvStore.removeItem('fragmenta_locale_v1')
    expect(kvStore.getItem('fragmenta_locale_v1')).toBeNull()
    expect(isKvStoreTauriMode()).toBe(false)
  })

  it('Tauri モードでは settings / credentials を分離保存し、再ハイドレートで再結合する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    let savedSettings = '{}'
    let savedCredentials = '{}'
    const backend: KvBackend = {
      loadAll: async () => ({
        settings: savedSettings,
        credentials: savedCredentials,
      }),
      saveSettings: async (content) => {
        savedSettings = content
      },
      saveCredentials: async (content) => {
        savedCredentials = content
      },
    }

    await hydrateKvStore(backend)
    expect(isKvStoreHydrated()).toBe(true)
    expect(isKvStoreTauriMode()).toBe(true)

    const workspaces = [
      {
        id: 'ws-1',
        name: 'Work',
        byosConfig: {
          mode: 'remote',
          provider: 's3',
          s3SecretAccessKey: 'super-secret-ws',
        },
      },
    ]
    kvStore.setItem('fragmenta_workspaces_v1', JSON.stringify(workspaces))
    kvStore.setItem(
      'fragmenta_byos_config_v1',
      JSON.stringify({
        mode: 'remote',
        provider: 's3',
        s3SecretAccessKey: 'super-secret-cfg',
      }),
    )
    kvStore.setItem(
      'fragmenta_byos_oauth_tokens_v1',
      JSON.stringify({ a: { access_token: 'tok' } }),
    )
    kvStore.setItem('fragmenta_theme_v1', 'dark')
    kvStore.setItem('fragmenta_accent_v1', 'blue')
    kvStore.setItem('fragmenta_locale_v1', 'ja')

    await flushKvStore()

    // settings.json に認証情報が含まれないこと
    expect(savedSettings).not.toContain('super-secret-ws')
    expect(savedSettings).not.toContain('super-secret-cfg')
    expect(savedSettings).not.toContain('fragmenta_byos_oauth_tokens_v1')

    // credentials.json に分離保存されていること
    expect(savedCredentials).toContain('super-secret-ws')
    expect(savedCredentials).toContain('super-secret-cfg')
    expect(savedCredentials).toContain('fragmenta_byos_oauth_tokens_v1')

    // 非機密のテーマ 2 キーのみ localStorage にミラーされること
    expect(localStorage.getItem('fragmenta_theme_v1')).toBe('dark')
    expect(localStorage.getItem('fragmenta_accent_v1')).toBe('blue')
    expect(localStorage.getItem('fragmenta_locale_v1')).toBeNull()
    expect(localStorage.getItem('fragmenta_byos_oauth_tokens_v1')).toBeNull()

    // 再ハイドレート後に s3SecretAccessKey が再結合されること
    resetKvStoreForTest()
    await hydrateKvStore(backend)
    const rehydratedWs = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{ byosConfig: { s3SecretAccessKey: string } }>
    expect(rehydratedWs[0].byosConfig.s3SecretAccessKey).toBe('super-secret-ws')
    const rehydratedCfg = JSON.parse(
      kvStore.getItem('fragmenta_byos_config_v1') ?? '{}',
    ) as { s3SecretAccessKey: string }
    expect(rehydratedCfg.s3SecretAccessKey).toBe('super-secret-cfg')
  })

  it('連続更新時は最新スナップショットが保存される', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const writes: string[] = []
    const backend: KvBackend = {
      loadAll: async () => ({ settings: '{}', credentials: '{}' }),
      saveSettings: async (content) => {
        writes.push(content)
      },
      saveCredentials: async () => undefined,
    }

    await hydrateKvStore(backend)
    kvStore.setItem('fragmenta_locale_v1', 'en')
    kvStore.setItem('fragmenta_locale_v1', 'ja')
    await flushKvStore()

    expect(writes).toHaveLength(1)
    expect(JSON.parse(writes[0])).toEqual({ fragmenta_locale_v1: 'ja' })
  })
})
