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
  reloadSettingsFromDisk,
  resetKvStoreForTest,
  setSettingsConflictResolver,
  type KvBackend,
} from './kvStore'
import type { ExternalSettingsAppliedEvent } from './settingsMerge'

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

    // 非機密のテーマキーのみ localStorage にミラーされること（accent は themeStore が直接管理）
    expect(localStorage.getItem('fragmenta_theme_v1')).toBe('dark')
    expect(localStorage.getItem('fragmenta_accent_v1')).toBeNull()
    expect(localStorage.getItem('fragmenta_locale_v1')).toBeNull()
    expect(files.state).not.toContain('fragmenta_accent_v1')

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

  it('保存時再読込で未知フィールドを破棄し、外部追加 WS・preferences 後勝ちをマージし、定義競合を確認できる', async () => {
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
          unknownField: 'should-be-dropped',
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
        extraTop: true,
        workspaces: [
          {
            ...initialSettings.workspaces[0],
            name: 'From File',
            extraWs: 'drop-me',
            preferences: {
              bundleChains: true,
              layoutMode: 'grid',
            },
          },
          {
            id: 'ws_ext',
            name: 'External Added',
            extraExt: 123,
            byosConfig: {
              mode: 'remote',
              provider: 'gitlab',
              gitlabUrl: 'https://gitlab.com',
              projectId: 'org/ext',
              branch: 'main',
              s3SecretAccessKey: 'must-not-persist',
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
    const saved = JSON.parse(files.settings) as Record<string, unknown> & {
      theme: string
      locale: string
      workspaces: Array<
        Record<string, unknown> & {
          id: string
          name: string
          preferences?: { bundleChains?: boolean }
        }
      >
    }
    expect(saved.theme).toBe('dark')
    expect(saved.locale).toBe('ja')
    expect('fonts' in saved).toBe(false)
    expect('extraTop' in saved).toBe(false)
    expect(saved.workspaces.map((w) => w.id)).toEqual(['ws_1', 'ws_ext'])
    expect(saved.workspaces[0].name).toBe('From File')
    expect(saved.workspaces[0].preferences?.bundleChains).toBe(true)
    expect('unknownField' in saved.workspaces[0]).toBe(false)
    expect('extraWs' in saved.workspaces[0]).toBe(false)
    expect('extraExt' in saved.workspaces[1]).toBe(false)
    expect(files.settings).not.toContain('must-not-persist')
    expect(events).toHaveLength(1)
    expect(events[0].locale).toBe('ja')
    expect(events[0].workspacesChanged).toBe(true)
    expect(events[0].changedPrefsWorkspaceIds).toEqual(['ws_1'])
  })

  it('フォーカス復帰時の再読込は無差分なら保存をスキップし、preferences キー削除を反映する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      theme: 'light',
      locale: 'en',
      workspaces: [
        {
          id: 'ws_1',
          name: 'WS 1',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/repo',
            branch: 'main',
          },
          preferences: {
            bundleChains: false,
            layoutMode: 'single',
          },
        },
      ],
    }
    const raw = `${JSON.stringify(initialSettings, null, 2)}\n`
    const saveSettings = vi.fn(async (content: string) => {
      files.settings = content
    })
    const files = {
      settings: raw,
      state: '{}',
      credentials: '{}',
    }
    const backend: KvBackend = {
      loadAll: async () => ({ ...files }),
      readSettings: async () => files.settings,
      saveSettings,
      saveState: async (content) => {
        files.state = content
      },
      saveCredentials: async (content) => {
        files.credentials = content
      },
    }

    await hydrateKvStore(backend)

    // 無差分時は saveSettings を呼ばない
    await reloadSettingsFromDisk()
    expect(saveSettings).not.toHaveBeenCalled()

    // ディスク側で preferences.bundleChains を削除
    const events: ExternalSettingsAppliedEvent[] = []
    onExternalSettingsApplied((e) => events.push(e))
    files.settings = `${JSON.stringify(
      {
        ...initialSettings,
        workspaces: [
          {
            ...initialSettings.workspaces[0],
            preferences: {
              layoutMode: 'single',
            },
          },
        ],
      },
      null,
      2,
    )}\n`

    await reloadSettingsFromDisk()
    expect(saveSettings).not.toHaveBeenCalled()
    expect(
      JSON.parse(kvStore.getItem('fragmenta_workspace_prefs_ws_1_v1') ?? '{}'),
    ).toEqual({
      layoutMode: 'single',
    })
    expect(events).toHaveLength(1)
    expect(events[0].changedPrefsWorkspaceIds).toEqual(['ws_1'])
  })

  it('競合確認で cancel した場合は途中結果をメモリ・ストア・ディスクのいずれにも残さない', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      theme: 'light',
      locale: 'en',
      workspaces: [
        {
          id: 'ws_1',
          name: 'First',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/1',
            branch: 'main',
          },
          preferences: {
            bundleChains: true,
          },
        },
        {
          id: 'ws_2',
          name: 'Second',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/2',
            branch: 'main',
          },
        },
      ],
    }
    const { files, backend } = createMemoryBackend({
      settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
    })
    await hydrateKvStore(backend)

    const diskUpdated = `${JSON.stringify(
      {
        ...initialSettings,
        locale: 'ja',
        workspaces: [
          {
            ...initialSettings.workspaces[0],
            name: 'First From Disk',
            preferences: {
              bundleChains: false,
            },
          },
          {
            ...initialSettings.workspaces[1],
            name: 'Second From Disk',
          },
        ],
      },
      null,
      2,
    )}\n`
    files.settings = diskUpdated

    const events: ExternalSettingsAppliedEvent[] = []
    onExternalSettingsApplied((e) => events.push(e))

    setSettingsConflictResolver(async (conflict) => {
      if (conflict.workspaceId === 'ws_1') return 'use-file'
      return 'cancel'
    })

    await reloadSettingsFromDisk()

    // メモリ・通知・ディスクがいずれも途中適用されていないこと
    expect(kvStore.getItem('fragmenta_locale_v1')).toBe('en')
    const memWs = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{ id: string; name: string }>
    expect(memWs.find((w) => w.id === 'ws_1')?.name).toBe('First')
    expect(
      JSON.parse(kvStore.getItem('fragmenta_workspace_prefs_ws_1_v1') ?? '{}'),
    ).toEqual({ bundleChains: true })
    expect(files.settings).toBe(diskUpdated)
    expect(events).toHaveLength(0)
  })

  it('起動時破損からフォーカス復帰で正常 JSON へ自動復帰する（案A）', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const saveSettings = vi.fn(async (content: string) => {
      files.settings = content
    })
    const files = {
      settings: '{ broken',
      state: JSON.stringify({
        schemaVersion: 1,
        localWorkspaces: [
          {
            id: 'ws_local',
            name: 'Local Keep',
          },
        ],
      }),
      credentials: '{}',
    }
    const backend: KvBackend = {
      loadAll: async () => ({ ...files }),
      readSettings: async () => files.settings,
      saveSettings,
      saveState: async (content) => {
        files.state = content
      },
      saveCredentials: async (content) => {
        files.credentials = content
      },
    }

    await hydrateKvStore(backend)
    expect(isSettingsFileCorrupted()).toBe(true)

    const corruptionEvents: boolean[] = []
    onSettingsCorruption((c) => corruptionEvents.push(c))
    const appliedEvents: ExternalSettingsAppliedEvent[] = []
    onExternalSettingsApplied((e) => appliedEvents.push(e))

    const recoveredSettings = `${JSON.stringify(
      {
        schemaVersion: 1,
        theme: 'dark',
        locale: 'ja',
        workspaces: [
          {
            id: 'ws_remote',
            name: 'Recovered Remote',
            byosConfig: {
              mode: 'remote',
              provider: 'gitlab',
              gitlabUrl: 'https://gitlab.com',
              projectId: 'org/repo',
              branch: 'main',
            },
            preferences: {
              bundleChains: false,
            },
          },
        ],
      },
      null,
      2,
    )}\n`
    files.settings = recoveredSettings

    await reloadSettingsFromDisk()

    expect(isSettingsFileCorrupted()).toBe(false)
    expect(corruptionEvents).toEqual([true, false])
    expect(saveSettings).not.toHaveBeenCalled()
    expect(kvStore.getItem('fragmenta_theme_v1')).toBe('dark')
    expect(kvStore.getItem('fragmenta_locale_v1')).toBe('ja')
    const memWs = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{ id: string }>
    expect(memWs.map((w) => w.id)).toEqual(['ws_local', 'ws_remote'])
    expect(appliedEvents).toHaveLength(1)
    expect(appliedEvents[0].theme).toBe('dark')
    expect(appliedEvents[0].locale).toBe('ja')
    expect(appliedEvents[0].workspacesChanged).toBe(true)
    expect(appliedEvents[0].changedPrefsWorkspaceIds).toEqual(['ws_remote'])
  })

  it('実行中破損からフォーカス復帰で正常 JSON を読むとベースラインで 3-way マージ復帰する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      theme: 'light',
      locale: 'en',
      workspaces: [],
    }
    const { files, backend } = createMemoryBackend({
      settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
    })
    await hydrateKvStore(backend)

    const corruptionEvents: boolean[] = []
    onSettingsCorruption((c) => corruptionEvents.push(c))

    // 実行中に破損し、アプリ側で theme を変更（上書きされない）
    files.settings = '{ broken runtime'
    kvStore.setItem('fragmenta_theme_v1', 'dark')
    await flushKvStore()
    expect(isSettingsFileCorrupted()).toBe(true)
    expect(files.settings).toBe('{ broken runtime')

    // ディスク側が修正され、locale だけ ja に変更
    files.settings = `${JSON.stringify(
      {
        schemaVersion: 1,
        theme: 'light',
        locale: 'ja',
        workspaces: [],
      },
      null,
      2,
    )}\n`

    await reloadSettingsFromDisk()
    expect(isSettingsFileCorrupted()).toBe(false)
    expect(corruptionEvents).toEqual([true, false])
    const saved = JSON.parse(files.settings) as {
      theme: string
      locale: string
    }
    expect(saved.theme).toBe('dark')
    expect(saved.locale).toBe('ja')
    expect(kvStore.getItem('fragmenta_locale_v1')).toBe('ja')
  })

  it('reloadSettingsFromDisk の連続呼び出し・ダイアログ待機中は二重実行されない', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      workspaces: [
        {
          id: 'ws_1',
          name: 'Original',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/1',
            branch: 'main',
          },
        },
      ],
    }
    const readSettings = vi.fn(async () => files.settings)
    const files = {
      settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
      state: '{}',
      credentials: '{}',
    }
    const backend: KvBackend = {
      loadAll: async () => ({ ...files }),
      readSettings,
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
    await hydrateKvStore(backend)

    files.settings = `${JSON.stringify(
      {
        ...initialSettings,
        workspaces: [{ ...initialSettings.workspaces[0], name: 'From Disk' }],
      },
      null,
      2,
    )}\n`

    let resolveDialog!: (choice: 'use-file' | 'keep-app' | 'cancel') => void
    const resolver = vi.fn(
      () =>
        new Promise<'use-file' | 'keep-app' | 'cancel'>((resolve) => {
          resolveDialog = resolve
        }),
    )
    setSettingsConflictResolver(resolver)

    const p1 = reloadSettingsFromDisk()
    const p2 = reloadSettingsFromDisk()
    await Promise.resolve()
    await Promise.resolve()

    expect(p1).toBe(p2)
    expect(readSettings).toHaveBeenCalledTimes(1)
    expect(resolver).toHaveBeenCalledTimes(1)

    resolveDialog('use-file')
    await p1
  })

  it('競合確認で keep-app を選ぶと定義本体のみ維持し、他 WS と preferences 後勝ち結果を保持する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      workspaces: [
        {
          id: 'ws_1',
          name: 'Original 1',
          accent: 'blue',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/1',
            branch: 'main',
          },
          preferences: {
            bundleChains: true,
            layoutMode: 'masonry',
          },
        },
        {
          id: 'ws_2',
          name: 'Original 2',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/2',
            branch: 'main',
          },
        },
      ],
    }
    const { files, backend } = createMemoryBackend({
      settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
    })
    await hydrateKvStore(backend)

    // アプリ側は ws_1.name を変更
    const appWs = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{ id: string; name: string }>
    appWs[0].name = 'App Name'
    kvStore.setItem('fragmenta_workspaces_v1', JSON.stringify(appWs))

    // ディスク側は ws_1.name と ws_1.preferences を変更、さらに ws_ext を追加
    files.settings = `${JSON.stringify(
      {
        schemaVersion: 1,
        workspaces: [
          {
            ...initialSettings.workspaces[0],
            name: 'Disk Name',
            preferences: {
              bundleChains: false,
              layoutMode: 'masonry',
            },
          },
          initialSettings.workspaces[1],
          {
            id: 'ws_ext',
            name: 'External WS',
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
    )}\n`

    setSettingsConflictResolver(async () => 'keep-app')
    await flushKvStore()

    const saved = JSON.parse(files.settings) as {
      workspaces: Array<{
        id: string
        name: string
        preferences?: { bundleChains?: boolean; layoutMode?: string }
      }>
    }
    expect(saved.workspaces.map((w) => w.id)).toEqual([
      'ws_1',
      'ws_2',
      'ws_ext',
    ])
    expect(saved.workspaces[0].name).toBe('App Name')
    expect(saved.workspaces[0].preferences).toEqual({
      bundleChains: false,
      layoutMode: 'masonry',
    })
  })

  it('外部削除された ID はアプリ側優先で復元し、アプリ側で削除した ID はディスクに同時編集があっても除去する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      workspaces: [
        {
          id: 'ws_keep',
          name: 'Keep Me',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/keep',
            branch: 'main',
          },
        },
        {
          id: 'ws_deleted_in_app',
          name: 'Delete In App',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/del',
            branch: 'main',
          },
        },
      ],
    }
    const { files, backend } = createMemoryBackend({
      settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
    })
    await hydrateKvStore(backend)

    // アプリ側で ws_deleted_in_app を削除
    const currentWs = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{ id: string }>
    kvStore.setItem(
      'fragmenta_workspaces_v1',
      JSON.stringify(currentWs.filter((w) => w.id !== 'ws_deleted_in_app')),
    )

    // ディスク側では ws_keep が削除され、ws_deleted_in_app は同時編集されている
    files.settings = `${JSON.stringify(
      {
        schemaVersion: 1,
        workspaces: [
          {
            ...initialSettings.workspaces[1],
            name: 'Edited On Disk',
          },
        ],
      },
      null,
      2,
    )}\n`

    await flushKvStore()

    const saved = JSON.parse(files.settings) as {
      workspaces: Array<{ id: string; name: string }>
    }
    expect(saved.workspaces.map((w) => w.id)).toEqual(['ws_keep'])
    expect(saved.workspaces[0].name).toBe('Keep Me')
  })

  it('preferences の全キー削除時にエントリ自体を除去し、theme/locale 削除も通知・反映する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      theme: 'dark',
      locale: 'ja',
      workspaces: [
        {
          id: 'ws_1',
          name: 'WS 1',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/1',
            branch: 'main',
          },
          preferences: {
            bundleChains: false,
            layoutMode: 'single',
          },
        },
      ],
    }
    const { files, backend } = createMemoryBackend({
      settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
    })
    await hydrateKvStore(backend)
    expect(localStorage.getItem('fragmenta_theme_v1')).toBe('dark')

    const events: ExternalSettingsAppliedEvent[] = []
    onExternalSettingsApplied((e) => events.push(e))

    files.settings = `${JSON.stringify(
      {
        schemaVersion: 1,
        workspaces: [
          {
            id: 'ws_1',
            name: 'WS 1',
            byosConfig: {
              mode: 'remote',
              provider: 'gitlab',
              gitlabUrl: 'https://gitlab.com',
              projectId: 'org/1',
              branch: 'main',
            },
          },
        ],
      },
      null,
      2,
    )}\n`

    await reloadSettingsFromDisk()

    expect(kvStore.getItem('fragmenta_theme_v1')).toBeNull()
    expect(localStorage.getItem('fragmenta_theme_v1')).toBeNull()
    expect(kvStore.getItem('fragmenta_locale_v1')).toBeNull()
    expect(kvStore.getItem('fragmenta_workspace_prefs_ws_1_v1')).toBeNull()
    expect(events).toHaveLength(1)
    expect('theme' in events[0]).toBe(true)
    expect(events[0].theme).toBeUndefined()
    expect('locale' in events[0]).toBe(true)
    expect(events[0].locale).toBeUndefined()
    expect(events[0].changedPrefsWorkspaceIds).toEqual(['ws_1'])
  })

  it('起動時破損からの自動復帰で正規化差分がある場合は整形済みで書き戻す', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const saveSettings = vi.fn(async (content: string) => {
      files.settings = content
    })
    const files = {
      settings: '{ broken',
      state: '{}',
      credentials: '{}',
    }
    const backend: KvBackend = {
      loadAll: async () => ({ ...files }),
      readSettings: async () => files.settings,
      saveSettings,
      saveState: async (content) => {
        files.state = content
      },
      saveCredentials: async (content) => {
        files.credentials = content
      },
    }

    await hydrateKvStore(backend)
    expect(isSettingsFileCorrupted()).toBe(true)

    files.settings = JSON.stringify({
      schemaVersion: 1,
      theme: 'light',
      unknownTop: 'drop',
      workspaces: [],
    })

    await reloadSettingsFromDisk()

    expect(isSettingsFileCorrupted()).toBe(false)
    expect(saveSettings).toHaveBeenCalledTimes(1)
    expect(files.settings).not.toContain('unknownTop')
    expect(files.settings.endsWith('\n')).toBe(true)
    expect(JSON.parse(files.settings)).toEqual({
      schemaVersion: 1,
      theme: 'light',
      workspaces: [],
    })
  })

  it('conflictResolver 未登録時はアプリ側未変更・ディスク側のみ変更の定義を自動採用する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      workspaces: [
        {
          id: 'ws_1',
          name: 'Original',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/1',
            branch: 'main',
          },
        },
      ],
    }
    const { files, backend } = createMemoryBackend({
      settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
    })
    await hydrateKvStore(backend)

    const events: ExternalSettingsAppliedEvent[] = []
    onExternalSettingsApplied((e) => events.push(e))

    files.settings = `${JSON.stringify(
      {
        ...initialSettings,
        workspaces: [{ ...initialSettings.workspaces[0], name: 'Disk Auto' }],
      },
      null,
      2,
    )}\n`

    await reloadSettingsFromDisk()

    const memWs = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{ id: string; name: string }>
    expect(memWs[0].name).toBe('Disk Auto')
    expect(events).toHaveLength(1)
    expect(events[0].workspacesChanged).toBe(true)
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

  it('hydrateKvStore は既存の localStorage fragmenta_accent_v1 を誤消去しない', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    localStorage.setItem('fragmenta_accent_v1', 'amber')
    const { files, backend } = createMemoryBackend({
      settings: `${JSON.stringify({ schemaVersion: 1, theme: 'dark', workspaces: [] }, null, 2)}\n`,
    })
    await hydrateKvStore(backend)
    expect(localStorage.getItem('fragmenta_theme_v1')).toBe('dark')
    expect(localStorage.getItem('fragmenta_accent_v1')).toBe('amber')
    await flushKvStore()
    expect(files.state).not.toContain('fragmenta_accent_v1')
  })

  it('use-file 適用時に既存 S3 シークレットを保持する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const initialSettings = {
      schemaVersion: 1,
      workspaces: [
        {
          id: 'ws_s3',
          name: 'Original S3',
          byosConfig: {
            mode: 'remote',
            provider: 's3',
            s3Endpoint: 'https://example.r2.cloudflarestorage.com',
            s3Region: 'auto',
            s3Bucket: 'bucket-a',
            s3ForcePathStyle: true,
          },
        },
      ],
    }
    const { files, backend } = createMemoryBackend({
      settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
      credentials: JSON.stringify({
        workspaceSecrets: {
          ws_s3: {
            s3AccessKeyId: 'AKIA-KEEP',
            s3SecretAccessKey: 'SECRET-KEEP',
          },
        },
      }),
    })
    await hydrateKvStore(backend)

    // アプリ側で名前を変更しつつ、ディスク側では別名と別バケットに変更する
    const wsList = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{ id: string; name: string }>
    kvStore.setItem(
      'fragmenta_workspaces_v1',
      JSON.stringify(
        wsList.map((w) => (w.id === 'ws_s3' ? { ...w, name: 'App Edit' } : w)),
      ),
    )

    files.settings = `${JSON.stringify(
      {
        schemaVersion: 1,
        workspaces: [
          {
            ...initialSettings.workspaces[0],
            name: 'Disk Edit',
            byosConfig: {
              ...initialSettings.workspaces[0].byosConfig,
              s3Bucket: 'bucket-b',
            },
          },
        ],
      },
      null,
      2,
    )}\n`

    setSettingsConflictResolver(async () => 'use-file')
    await flushKvStore()

    const afterWs = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{
      id: string
      name: string
      byosConfig?: {
        s3Bucket?: string
        s3AccessKeyId?: string
        s3SecretAccessKey?: string
      }
    }>
    expect(afterWs[0].name).toBe('Disk Edit')
    expect(afterWs[0].byosConfig?.s3Bucket).toBe('bucket-b')
    expect(afterWs[0].byosConfig?.s3AccessKeyId).toBe('AKIA-KEEP')
    expect(afterWs[0].byosConfig?.s3SecretAccessKey).toBe('SECRET-KEEP')
  })

  it('起動時破損からの自動復帰で既存リモート WS 除去と theme/locale 削除を反映する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const { files, backend } = createMemoryBackend({
      settings: '{ broken',
      state: JSON.stringify({
        schemaVersion: 1,
        localWorkspaces: [{ id: 'ws_local', name: 'Local WS' }],
      }),
      credentials: '{}',
    })
    await hydrateKvStore(backend)
    expect(isSettingsFileCorrupted()).toBe(true)

    // 破損中にメモリ上へリモート WS と theme/locale が入った状態を再現
    kvStore.setItem('fragmenta_theme_v1', 'dark')
    kvStore.setItem('fragmenta_locale_v1', 'ja')
    kvStore.setItem(
      'fragmenta_workspaces_v1',
      JSON.stringify([
        { id: 'ws_local', name: 'Local WS' },
        {
          id: 'ws_stale_remote',
          name: 'Stale Remote',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/stale',
            branch: 'main',
          },
        },
      ]),
    )
    expect(localStorage.getItem('fragmenta_theme_v1')).toBe('dark')

    const events: ExternalSettingsAppliedEvent[] = []
    onExternalSettingsApplied((e) => events.push(e))

    // 復帰した settings.json には ws_stale_remote・theme・locale が存在しない
    files.settings = `${JSON.stringify({ schemaVersion: 1, workspaces: [] }, null, 2)}\n`
    await reloadSettingsFromDisk()

    expect(isSettingsFileCorrupted()).toBe(false)
    expect(kvStore.getItem('fragmenta_theme_v1')).toBeNull()
    expect(localStorage.getItem('fragmenta_theme_v1')).toBeNull()
    expect(kvStore.getItem('fragmenta_locale_v1')).toBeNull()
    const afterWs = JSON.parse(
      kvStore.getItem('fragmenta_workspaces_v1') ?? '[]',
    ) as Array<{ id: string }>
    expect(afterWs.map((w) => w.id)).toEqual(['ws_local'])
    expect(events).toHaveLength(1)
    expect(events[0].workspacesChanged).toBe(true)
    expect('theme' in events[0]).toBe(true)
    expect(events[0].theme).toBeUndefined()
    expect('locale' in events[0]).toBe(true)
    expect(events[0].locale).toBeUndefined()
  })

  it('kvStore.removeItem は Tauri 経路と Web 経路の両方で動作する', async () => {
    // Web 経路
    vi.stubEnv('VITE_TAURI', 'false')
    localStorage.setItem('fragmenta_theme_v1', 'dark')
    kvStore.removeItem('fragmenta_theme_v1')
    expect(localStorage.getItem('fragmenta_theme_v1')).toBeNull()

    // Tauri 経路
    vi.stubEnv('VITE_TAURI', 'true')
    const { files, backend } = createMemoryBackend({
      settings: `${JSON.stringify({ schemaVersion: 1, theme: 'dark', workspaces: [] }, null, 2)}\n`,
    })
    await hydrateKvStore(backend)
    expect(kvStore.getItem('fragmenta_theme_v1')).toBe('dark')
    expect(localStorage.getItem('fragmenta_theme_v1')).toBe('dark')

    kvStore.removeItem('fragmenta_theme_v1')
    await flushKvStore()

    expect(kvStore.getItem('fragmenta_theme_v1')).toBeNull()
    expect(localStorage.getItem('fragmenta_theme_v1')).toBeNull()
    expect(JSON.parse(files.settings)).toEqual({
      schemaVersion: 1,
      workspaces: [],
    })
  })

  it('hydrateKvStore は loadAll 例外時に空のメモリ状態へフォールバックする', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const backend: KvBackend = {
      loadAll: async () => {
        throw new Error('disk failure')
      },
      readSettings: async () => '{}',
      saveSettings: async () => undefined,
      saveState: async () => undefined,
      saveCredentials: async () => undefined,
    }
    await hydrateKvStore(backend)
    expect(kvStore.getItem('fragmenta_theme_v1')).toBeNull()
    expect(kvStore.getItem('fragmenta_workspaces_v1')).toBeNull()
    expect(isSettingsFileCorrupted()).toBe(false)
  })
})
