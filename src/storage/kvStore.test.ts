import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  flushKvStore,
  hydrateKvStore,
  isKvStoreHydrated,
  isKvStoreTauriMode,
  isSettingsFileCorrupted,
  kvStore,
  onExternalSettingsApplied,
  onSettingsCorruption,
  resetKvStoreForTest,
  setSettingsConflictResolver,
  type ExternalSettingsAppliedEvent,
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

function createMemoryBackend(initial?: {
  settings?: string
  state?: string
  credentials?: string
}) {
  const files = {
    settings: initial?.settings ?? '{}',
    state: initial?.state ?? '{}',
    credentials: initial?.credentials ?? '{}',
  }
  const backend: KvBackend = {
    loadAll: async () => ({ ...files }),
    readSettings: async () => files.settings,
    saveSettings: async (content) => {
      files.settings = content
    },
    saveState: async (content) => {
      files.state = content
    },
    saveCredentials: async (content) => {
      files.credentials = content
    },
  }
  return { files, backend }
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

  it('Tauri モードでは settings.json / state.json / credentials.json を構造化分離し、再ハイドレートで再結合する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const { files, backend } = createMemoryBackend()

    await hydrateKvStore(backend)
    expect(isKvStoreHydrated()).toBe(true)
    expect(isKvStoreTauriMode()).toBe(true)

    const workspaces = [
      {
        id: 'ws_remote',
        name: 'Remote S3',
        icon: 'briefcase',
        accent: 'blue',
        syncFilePath: 'ws_remote/notes.json',
        updatedAt: '2026-01-01T00:00:00.000Z',
        remoteMetaSynced: true,
        byosConfig: {
          mode: 'remote',
          provider: 's3',
          gitlabUrl: 'https://gitlab.com',
          s3Endpoint: 'https://example.r2.cloudflarestorage.com',
          s3Region: 'auto',
          s3Bucket: 'my-bucket',
          s3ForcePathStyle: true,
          s3AccessKeyId: 'AKIA-SECRET-ID',
          s3SecretAccessKey: 'super-secret-ws',
        },
      },
      {
        id: 'ws_local',
        name: 'Local Only',
        accent: 'green',
        syncFilePath: 'ws_local/notes.json',
        updatedAt: '2026-01-02T00:00:00.000Z',
        byosConfig: {
          mode: 'local',
          provider: 'gitlab',
        },
      },
    ]
    kvStore.setItem('fragmenta_workspaces_v1', JSON.stringify(workspaces))
    kvStore.setItem(
      'fragmenta_workspace_prefs_ws_remote_v1',
      JSON.stringify({
        sortBy: 'updated_desc',
        bundleChains: true,
        layoutMode: 'masonry',
        autoSync: true,
      }),
    )
    kvStore.setItem(
      'fragmenta_workspace_prefs_ws_local_v1',
      JSON.stringify({
        sortBy: 'manual',
        bundleChains: false,
        layoutMode: 'grid',
      }),
    )
    kvStore.setItem('fragmenta_active_workspace_v1', 'ws_remote')
    kvStore.setItem(
      'fragmenta_byos_oauth_tokens_v1',
      JSON.stringify({ a: { access_token: 'tok' } }),
    )
    kvStore.setItem('fragmenta_theme_v1', 'dark')
    kvStore.setItem('fragmenta_accent_v1', 'blue')
    kvStore.setItem('fragmenta_locale_v1', 'ja')

    await flushKvStore()

    // 整形済み JSON（2スペース + 末尾改行）
    expect(files.settings.endsWith('\n')).toBe(true)
    const parsedSettings = JSON.parse(files.settings) as Record<string, unknown>
    expect(parsedSettings.schemaVersion).toBe(1)
    expect(parsedSettings.theme).toBe('dark')
    expect(parsedSettings.locale).toBe('ja')
    // mode: 'local' や機密・未使用プロバイダ情報は含まれない
    expect(files.settings).not.toContain('ws_local')
    expect(files.settings).not.toContain('AKIA-SECRET-ID')
    expect(files.settings).not.toContain('super-secret-ws')
    expect(files.settings).not.toContain('gitlabUrl')
    expect(files.settings).not.toContain('syncFilePath')
    expect(files.settings).not.toContain('updatedAt')
    expect(files.settings).not.toContain('autoSync')
    expect(files.settings).not.toContain('remoteMetaSynced')
    expect(files.settings).not.toContain('fragmenta_byos_oauth_tokens_v1')

    expect(parsedSettings.workspaces).toEqual([
      {
        id: 'ws_remote',
        name: 'Remote S3',
        icon: 'briefcase',
        accent: 'blue',
        byosConfig: {
          mode: 'remote',
          provider: 's3',
          s3Endpoint: 'https://example.r2.cloudflarestorage.com',
          s3Region: 'auto',
          s3Bucket: 'my-bucket',
          s3ForcePathStyle: true,
        },
        preferences: {
          bundleChains: true,
          layoutMode: 'masonry',
        },
      },
    ])

    // state.json にローカル WS と端末状態・並び順が保存されていること
    const parsedState = JSON.parse(files.state) as Record<string, unknown>
    expect(parsedState.schemaVersion).toBe(1)
    expect(parsedState.activeWorkspaceId).toBe('ws_remote')
    expect(parsedState.workspaceOrder).toEqual(['ws_remote', 'ws_local'])
    expect(files.state).toContain('ws_local')
    expect(files.state).toContain('autoSync')

    // credentials.json に accessKeyId / secretAccessKey の両方が分離保存されていること
    const parsedCreds = JSON.parse(files.credentials) as {
      keys: Record<string, string>
      workspaceSecrets: Record<
        string,
        { s3AccessKeyId?: string; s3SecretAccessKey?: string }
      >
    }
    expect(parsedCreds.workspaceSecrets.ws_remote).toEqual({
      s3AccessKeyId: 'AKIA-SECRET-ID',
      s3SecretAccessKey: 'super-secret-ws',
    })
    expect(parsedCreds.keys.fragmenta_byos_oauth_tokens_v1).toBeTruthy()

    // 非機密のテーマ 2 キーのみ localStorage にミラーされること
    expect(localStorage.getItem('fragmenta_theme_v1')).toBe('dark')
    expect(localStorage.getItem('fragmenta_accent_v1')).toBe('blue')
    expect(localStorage.getItem('fragmenta_locale_v1')).toBeNull()

    // 再ハイドレート後に結合・復元されること
    resetKvStoreForTest()
    await hydrateKvStore(backend)
    const rehydratedWs = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{
      id: string
      syncFilePath: string
      byosConfig?: { s3AccessKeyId?: string; s3SecretAccessKey?: string }
    }>
    expect(rehydratedWs.map((w) => w.id)).toEqual(['ws_remote', 'ws_local'])
    expect(rehydratedWs[0].syncFilePath).toBe('ws_remote/notes.json')
    expect(rehydratedWs[0].byosConfig?.s3AccessKeyId).toBe('AKIA-SECRET-ID')
    expect(rehydratedWs[0].byosConfig?.s3SecretAccessKey).toBe(
      'super-secret-ws',
    )
    expect(
      JSON.parse(
        kvStore.getItem('fragmenta_workspace_prefs_ws_remote_v1') ?? '{}',
      ),
    ).toEqual({
      bundleChains: true,
      layoutMode: 'masonry',
      sortBy: 'updated_desc',
      autoSync: true,
    })
  })

  it('旧フラット形式 settings.json のハイドレート時に新スキーマへ移行書き出しする', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const { files, backend } = createMemoryBackend({
      settings: JSON.stringify({
        fragmenta_theme_v1: 'light',
        fragmenta_locale_v1: 'en',
        fragmenta_active_workspace_v1: 'ws1',
        fragmenta_workspaces_v1: JSON.stringify([
          {
            id: 'ws1',
            name: 'Legacy WS',
            byosConfig: {
              mode: 'remote',
              provider: 's3',
              s3Bucket: 'legacy-bucket',
              s3AccessKeyId: 'AKIA-LEGACY',
              s3SecretAccessKey: '',
            },
          },
        ]),
      }),
      credentials: JSON.stringify({
        keys: {},
        workspaceSecrets: { ws1: 'legacy-secret' },
      }),
    })

    await hydrateKvStore(backend)
    expect(JSON.parse(files.settings).schemaVersion).toBe(1)
    expect(files.settings).not.toContain('AKIA-LEGACY')
    expect(files.settings).not.toContain('legacy-secret')
    expect(JSON.parse(files.state).activeWorkspaceId).toBe('ws1')
    expect(JSON.parse(files.credentials).workspaceSecrets.ws1).toEqual({
      s3AccessKeyId: 'AKIA-LEGACY',
      s3SecretAccessKey: 'legacy-secret',
    })
  })

  it('破損した settings.json を自動上書きせず通知する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const { files, backend } = createMemoryBackend({
      settings: '{ invalid json',
    })

    await hydrateKvStore(backend)
    expect(isSettingsFileCorrupted()).toBe(true)

    const notified = vi.fn()
    onSettingsCorruption(notified)
    expect(notified).toHaveBeenCalledWith(true)

    kvStore.setItem('fragmenta_locale_v1', 'ja')
    await flushKvStore()
    expect(files.settings).toBe('{ invalid json')
  })

  it('保存時再読込で未知フィールド・外部追加 WS・preferences 後勝ちをマージし、定義競合を確認できる', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      theme: 'light',
      locale: 'en',
      fonts: { ui: 'Inter' },
      workspaces: [
        {
          id: 'ws_1',
          name: 'Original',
          accent: 'blue',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/repo',
            branch: 'main',
          },
          preferences: {
            bundleChains: false,
            layoutMode: 'grid',
          },
        },
      ],
    }
    const { files, backend } = createMemoryBackend({
      settings: JSON.stringify(initialSettings, null, 2),
    })
    await hydrateKvStore(backend)

    const events: ExternalSettingsAppliedEvent[] = []
    onExternalSettingsApplied((e) => events.push(e))

    // ディスク側を外部編集（locale, preferences, ws_1.name, 新規 ws_ext を追加）
    files.settings = JSON.stringify(
      {
        ...initialSettings,
        locale: 'ja',
        workspaces: [
          {
            ...initialSettings.workspaces[0],
            name: 'From File',
            preferences: {
              bundleChains: true,
              layoutMode: 'grid',
            },
          },
          {
            id: 'ws_ext',
            name: 'External Added',
            byosConfig: {
              mode: 'remote',
              provider: 'gitlab',
              gitlabUrl: 'https://gitlab.com',
              projectId: 'org/ext',
              branch: 'main',
            },
          },
        ],
      },
      null,
      2,
    )

    const resolver = vi.fn(async () => 'use-file' as const)
    setSettingsConflictResolver(resolver)

    // アプリ側は theme のみ変更
    kvStore.setItem('fragmenta_theme_v1', 'dark')
    await flushKvStore()

    expect(resolver).toHaveBeenCalledTimes(1)
    const saved = JSON.parse(files.settings) as {
      theme: string
      locale: string
      fonts: { ui: string }
      workspaces: Array<{
        id: string
        name: string
        preferences?: { bundleChains?: boolean }
      }>
    }
    expect(saved.theme).toBe('dark')
    expect(saved.locale).toBe('ja')
    expect(saved.fonts).toEqual({ ui: 'Inter' })
    expect(saved.workspaces.map((w) => w.id)).toEqual(['ws_1', 'ws_ext'])
    expect(saved.workspaces[0].name).toBe('From File')
    expect(saved.workspaces[0].preferences?.bundleChains).toBe(true)
    expect(events).toHaveLength(1)
    expect(events[0].locale).toBe('ja')
    expect(events[0].workspacesChanged).toBe(true)
    expect(events[0].changedPrefsWorkspaceIds).toEqual(['ws_1'])
  })

  it('連続更新時は最新スナップショットが保存される', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const writes: string[] = []
    const backend: KvBackend = {
      loadAll: async () => ({ settings: '{}', state: '{}', credentials: '{}' }),
      readSettings: async () => '{}',
      saveSettings: async (content) => {
        writes.push(content)
      },
      saveState: async () => undefined,
      saveCredentials: async () => undefined,
    }

    await hydrateKvStore(backend)
    kvStore.setItem('fragmenta_locale_v1', 'en')
    kvStore.setItem('fragmenta_locale_v1', 'ja')
    await flushKvStore()

    expect(writes).toHaveLength(1)
    expect(JSON.parse(writes[0])).toEqual({
      schemaVersion: 1,
      locale: 'ja',
      workspaces: [],
    })
  })
})
