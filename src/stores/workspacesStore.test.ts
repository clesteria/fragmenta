import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getByosSnapshotKey,
  getLocalDefaultByosConfig,
  getWorkspaceSyncFilePath,
  type ByosConfig,
} from '../byos'
import {
  getWorkspacePrefsStorageKey,
  loadWorkspacePrefs,
  saveWorkspacePrefs,
} from '../hooks/useViewPreferences'
import { InMemoryImageStore } from '../storage/imageStore'
import {
  InMemorySnapshotStore,
  getLocalSnapshotKey,
} from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import {
  createWorkspacesStore,
  hasWorkspaceRemoteMetaChanged,
  shouldMarkWorkspaceRemoteMetaPending,
} from './workspacesStore'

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
  })
  return store
}

describe('createWorkspacesStore', () => {
  beforeEach(() => {
    installMockLocalStorage()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ワークスペースごとに異なる BYOS 設定を localStorage に保存し切り替えられる', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createWorkspacesStore({
        snapshotStore,
        imageStore,
      })
    })
    try {
      expect(store.activeByosConfig().mode).toBe('local')
      const initialId = store.activeWorkspaceId()

      const remoteWs = await store.createWorkspace({
        id: 'wsgitlab',
        name: 'GitLab WS',
        byosConfig: {
          ...getLocalDefaultByosConfig(),
          mode: 'remote',
          provider: 'gitlab',
          gitlabUrl: 'https://gitlab.example.com',
          projectId: 'group/notes',
        },
      })

      expect(remoteWs.byosConfig?.mode).toBe('remote')
      flush()
      expect(store.activeWorkspaceId()).toBe('wsgitlab')
      expect(store.activeByosConfig().provider).toBe('gitlab')
      expect(store.activeByosConfig().projectId).toBe('group/notes')

      store.selectWorkspace(initialId)
      flush()
      expect(store.activeByosConfig().mode).toBe('local')

      store.updateWorkspaceByosConfig(initialId, {
        ...getLocalDefaultByosConfig(),
        mode: 'remote',
        provider: 's3',
        s3Endpoint: 'https://s3.example.com',
        s3Bucket: 'my-bucket',
        s3AccessKeyId: 'AKIA123',
        s3SecretAccessKey: 'SEC123',
      })
      flush()

      expect(store.activeByosConfig().mode).toBe('remote')
      expect(store.activeByosConfig().provider).toBe('s3')
      expect(store.activeByosConfig().s3Bucket).toBe('my-bucket')
    } finally {
      dispose()
    }

    // 別インスタンスで再読込しても localStorage から復元される
    createRoot((dispose) => {
      try {
        const reloaded = createWorkspacesStore({
          snapshotStore,
          imageStore,
        })
        expect(reloaded.workspaces().some((w) => w.id === 'wsgitlab')).toBe(
          true,
        )
        expect(reloaded.activeWorkspaceId()).not.toBe('wsgitlab')
        expect(reloaded.activeByosConfig().provider).toBe('s3')
        expect(reloaded.activeByosConfig().s3AccessKeyId).toBe('AKIA123')
      } finally {
        dispose()
      }
    })
  })

  it('publicWorkspaceConfig が指定されている場合は初期ワークスペースに公開設定を適用する', () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    createRoot((dispose) => {
      try {
        const store = createWorkspacesStore({
          snapshotStore,
          imageStore,
          publicWorkspaceConfig: {
            ...getLocalDefaultByosConfig(),
            mode: 'remote',
            provider: 's3',
            s3PublicUrl: 'https://cdn.example.com',
          },
        })

        expect(store.workspaces()).toHaveLength(1)
        expect(store.activeByosConfig().mode).toBe('remote')
        expect(store.activeByosConfig().s3PublicUrl).toBe(
          'https://cdn.example.com',
        )
      } finally {
        dispose()
      }
    })
  })

  it('workspacesEnabled=false かつ publicWorkspaceConfig 指定時は localStorage の他ワークスペースを表示・切替させず固定する', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    localStorage.setItem(
      'fragmenta_workspaces_v1',
      JSON.stringify([
        {
          id: 'other-ws',
          name: 'Other',
          syncFilePath: 'other-ws/notes.json',
          updatedAt: '2026-01-01T00:00:00.000Z',
          byosConfig: getLocalDefaultByosConfig(),
        },
      ]),
    )
    localStorage.setItem('fragmenta_active_workspace_v1', 'other-ws')

    const publicConfig = {
      ...getLocalDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 's3' as const,
      s3PublicUrl: 'https://cdn.example.com',
    }

    await createRoot(async (dispose) => {
      try {
        const [restrictToPublic, setRestrictToPublic] = createSignal(true)
        const store = createWorkspacesStore({
          snapshotStore,
          imageStore,
          publicWorkspaceConfig: publicConfig,
          publicWorkspaceId: 'pub-fixed',
          workspacesEnabled: false,
          restrictToPublicWorkspace: restrictToPublic,
        })

        // 内部の全件リストは他ワークスペースを保持し、表示用リストのみ 1 件へ絞り込む
        expect(store.workspaces().map((w) => w.id)).toEqual([
          'pub-fixed',
          'other-ws',
        ])
        expect(store.visibleWorkspaces()).toHaveLength(1)
        expect(store.visibleWorkspaces()[0].id).toBe('pub-fixed')
        expect(store.activeWorkspaceId()).toBe('pub-fixed')
        expect(store.activeByosConfig().s3PublicUrl).toBe(
          'https://cdn.example.com',
        )

        store.selectWorkspace('other-ws')
        expect(store.activeWorkspaceId()).toBe('pub-fixed')

        await expect(store.createWorkspace({ name: 'New' })).rejects.toThrow()
        await expect(store.deleteWorkspace('pub-fixed')).rejects.toThrow()

        // localStorage に残存していた他ワークスペース自体は破壊されない
        const raw = localStorage.getItem('fragmenta_workspaces_v1')
        expect(raw).toContain('other-ws')
        expect(store.hasResolvedRemoteMeta()).toBe(false)

        store.applyRemoteWorkspaceMeta('pub-fixed', {
          id: 'pub-fixed',
          name: 'Remote Public',
          icon: 'globe',
        })
        flush()
        expect(store.hasResolvedRemoteMeta()).toBe(true)
        expect(store.activeWorkspace().name).toBe('Remote Public')

        // 認証成立により restrictToPublic が解除されると他ワークスペースも選択・作成可能になる
        // ただし解除直後は公開ワークスペースを選択したまま維持する
        setRestrictToPublic(false)
        flush()
        expect(store.activeWorkspaceId()).toBe('pub-fixed')
        expect(store.visibleWorkspaces()).toHaveLength(2)

        store.selectWorkspace('other-ws')
        flush()
        expect(store.activeWorkspaceId()).toBe('other-ws')

        const created = await store.createWorkspace({ name: 'New WS' })
        flush()
        expect(store.activeWorkspaceId()).toBe(created.id)

        // ログアウト・失効等で再制限された場合は安全に公開ワークスペースへ戻る
        setRestrictToPublic(true)
        flush()
        expect(store.visibleWorkspaces()).toHaveLength(1)
        expect(store.activeWorkspaceId()).toBe('pub-fixed')
        expect(localStorage.getItem('fragmenta_active_workspace_v1')).toBe(
          'pub-fixed',
        )
      } finally {
        dispose()
      }
    })
  })

  it('workspacesEnabled=false でも初期から認証済み（restrictToPublic=false）であれば localStorage の選択中ワークスペースを復元する', () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    localStorage.setItem(
      'fragmenta_workspaces_v1',
      JSON.stringify([
        {
          id: 'other-ws',
          name: 'Other',
          syncFilePath: 'other-ws/notes.json',
          updatedAt: '2026-01-01T00:00:00.000Z',
          byosConfig: getLocalDefaultByosConfig(),
        },
      ]),
    )
    localStorage.setItem('fragmenta_active_workspace_v1', 'other-ws')

    const publicConfig = {
      ...getLocalDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 's3' as const,
      s3PublicUrl: 'https://cdn.example.com',
    }

    createRoot((dispose) => {
      try {
        const store = createWorkspacesStore({
          snapshotStore,
          imageStore,
          publicWorkspaceConfig: publicConfig,
          publicWorkspaceId: 'pub-fixed',
          workspacesEnabled: false,
          restrictToPublicWorkspace: () => false,
        })

        expect(store.visibleWorkspaces().map((w) => w.id)).toEqual([
          'pub-fixed',
          'other-ws',
        ])
        expect(store.activeWorkspaceId()).toBe('other-ws')
      } finally {
        dispose()
      }
    })
  })

  it('createWorkspace は重複 ID 指定時に既存ワークスペース名を含むエラーを返し、不正 ID を拒否する', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    localStorage.setItem(
      'fragmenta_workspaces_v1',
      JSON.stringify([
        {
          id: 'existing123',
          name: 'Existing Note Space',
          syncFilePath: 'existing123/notes.json',
          updatedAt: '2026-01-01T00:00:00.000Z',
          byosConfig: getLocalDefaultByosConfig(),
        },
      ]),
    )

    await createRoot(async (dispose) => {
      try {
        const store = createWorkspacesStore({
          snapshotStore,
          imageStore,
        })

        await expect(
          store.createWorkspace({ name: 'Duplicate', id: 'existing123' }),
        ).rejects.toThrow(/Existing Note Space/)

        await expect(
          store.createWorkspace({ name: 'Invalid', id: 'Invalid-ID' }),
        ).rejects.toThrow()
      } finally {
        dispose()
      }
    })
  })

  it('updateWorkspace でリモートワークスペースの表示設定を変更すると remoteMetaSynced を引き継ぎスナップショットへ未同期変更を保存する', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remoteConfig = {
      ...getLocalDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 's3' as const,
      s3PublicUrl: 'https://cdn.example.com',
      s3Endpoint: 'https://s3.example.com',
      s3Bucket: 'my-bucket',
    }
    const ws = {
      id: 'pubws01',
      name: 'Public WS',
      syncFilePath: 'pubws01/notes.json',
      updatedAt: '2026-01-01T00:00:00.000Z',
      remoteMetaSynced: true,
      showNoteDate: true,
      byosConfig: remoteConfig,
    }
    localStorage.setItem('fragmenta_workspaces_v1', JSON.stringify([ws]))
    localStorage.setItem('fragmenta_active_workspace_v1', 'pubws01')

    const snapKey = getByosSnapshotKey(
      remoteConfig,
      getWorkspaceSyncFilePath(ws),
    )
    await snapshotStore.save(snapKey, {
      notes: [],
      decks: [],
      revision: 'rev-1',
      baseRevision: 'rev-1',
      hasPendingChanges: false,
      workspace: {
        id: 'pubws01',
        name: 'Public WS',
        showNoteDate: true,
      },
      updatedAt: '2026-01-01T00:00:00.000Z',
    })

    await createRoot(async (dispose) => {
      try {
        const store = createWorkspacesStore({
          snapshotStore,
          imageStore,
          isRemoteWorkspaceAuthenticated: () => true,
        })

        const updated = await store.updateWorkspace('pubws01', {
          id: 'pubws01',
          name: 'Public WS',
          showNoteDate: false,
          byosConfig: remoteConfig,
        })

        expect(updated.remoteMetaSynced).toBe(true)
        expect(updated.showNoteDate).toBe(false)
        expect(hasWorkspaceRemoteMetaChanged(ws, updated)).toBe(true)
        expect(hasWorkspaceRemoteMetaChanged(updated, updated)).toBe(false)

        const savedSnap = await snapshotStore.load(snapKey)
        expect(savedSnap?.hasPendingChanges).toBe(true)
        expect(savedSnap?.baseRevision).toBe('rev-1')
        expect(savedSnap?.workspace?.showNoteDate).toBe(false)
      } finally {
        dispose()
      }
    })
  })

  it('未認証リモートワークスペースの基本設定を変更してもスナップショットに未同期変更を立てない', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const remoteConfig = {
      ...getLocalDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 's3' as const,
      s3PublicUrl: 'https://cdn.example.com',
      s3Endpoint: 'https://s3.example.com',
      s3Bucket: 'my-bucket',
    }
    const ws: WorkspaceMeta = {
      id: 'unauth01',
      name: 'Unauth Remote',
      syncFilePath: 'unauth01/notes.json',
      updatedAt: '2026-01-01T00:00:00.000Z',
      remoteMetaSynced: true,
      showNoteDate: true,
      byosConfig: remoteConfig,
    }
    localStorage.setItem('fragmenta_workspaces_v1', JSON.stringify([ws]))
    localStorage.setItem('fragmenta_active_workspace_v1', 'unauth01')

    const snapKey = getByosSnapshotKey(
      remoteConfig,
      getWorkspaceSyncFilePath(ws),
    )
    await snapshotStore.save(snapKey, {
      notes: [],
      decks: [],
      revision: 'rev-1',
      baseRevision: 'rev-1',
      hasPendingChanges: false,
      workspace: {
        id: 'unauth01',
        name: 'Unauth Remote',
        showNoteDate: true,
      },
      updatedAt: '2026-01-01T00:00:00.000Z',
    })

    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createWorkspacesStore({
        snapshotStore,
        imageStore,
      })
    })
    try {
      const updated = await store.updateWorkspace('unauth01', {
        id: 'unauth01',
        name: 'Local Renamed',
        showNoteDate: false,
        byosConfig: remoteConfig,
      })
      flush()

      expect(updated.name).toBe('Local Renamed')
      const savedSnap = await snapshotStore.load(snapKey)
      expect(savedSnap?.hasPendingChanges).toBe(false)
      expect(savedSnap?.workspace?.name).toBe('Unauth Remote')
      expect(savedSnap?.workspace?.showNoteDate).toBe(true)

      // 認証・同期後はリモート側メタデータで上書きされる
      store.applyRemoteWorkspaceMeta('unauth01', {
        id: 'unauth01',
        name: 'Unauth Remote',
        showNoteDate: true,
      })
      flush()
      expect(store.activeWorkspace().name).toBe('Unauth Remote')
      expect(store.activeWorkspace().showNoteDate).toBe(true)
    } finally {
      dispose()
    }
  })

  it('ローカルからリモートへの切り替えや接続先変更時は pending 化対象外となる', () => {
    const localWs: WorkspaceMeta = {
      id: 'wsguide',
      name: '使い方・基本操作',
      icon: 'guide',
      syncFilePath: 'wsguide/notes.json',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    const remoteConfigA: ByosConfig = {
      ...getLocalDefaultByosConfig(),
      mode: 'remote',
      provider: 'gitlab',
      gitlabUrl: 'https://gitlab.example.com',
      projectId: 'user/notes',
      branch: 'main',
      clientId: '',
    }
    const remoteConfigB: ByosConfig = {
      ...remoteConfigA,
      projectId: 'user/other-notes',
    }

    const switchedToRemote: WorkspaceMeta = {
      ...localWs,
      icon: undefined,
      byosConfig: remoteConfigA,
    }
    expect(hasWorkspaceRemoteMetaChanged(localWs, switchedToRemote)).toBe(true)
    expect(
      shouldMarkWorkspaceRemoteMetaPending(localWs, switchedToRemote),
    ).toBe(false)

    const switchedRemoteTarget: WorkspaceMeta = {
      ...switchedToRemote,
      name: 'Renamed',
      byosConfig: remoteConfigB,
    }
    expect(
      shouldMarkWorkspaceRemoteMetaPending(
        switchedToRemote,
        switchedRemoteTarget,
      ),
    ).toBe(false)

    const updatedSameRemote: WorkspaceMeta = {
      ...switchedToRemote,
      showNoteDate: false,
    }
    expect(
      shouldMarkWorkspaceRemoteMetaPending(switchedToRemote, updatedSameRemote),
    ).toBe(true)
  })

  it('ローカルワークスペースの ID 変更・削除時に SnapshotStore のデータが移管・削除される', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const localWsA: WorkspaceMeta = {
      id: 'locala',
      name: 'Local A',
      syncFilePath: 'locala/notes.json',
      updatedAt: '2026-01-01T00:00:00.000Z',
      byosConfig: getLocalDefaultByosConfig(),
    }
    const localWsB: WorkspaceMeta = {
      id: 'localb',
      name: 'Local B',
      syncFilePath: 'localb/notes.json',
      updatedAt: '2026-01-01T00:00:00.000Z',
      byosConfig: getLocalDefaultByosConfig(),
    }
    localStorage.setItem(
      'fragmenta_workspaces_v1',
      JSON.stringify([localWsA, localWsB]),
    )
    localStorage.setItem('fragmenta_active_workspace_v1', 'locala')

    await snapshotStore.save(getLocalSnapshotKey('locala'), {
      notes: [
        {
          id: 'n1',
          user_id: 'local-user',
          content: 'test',
          color: 'default',
          tags: [],
          is_pinned: false,
          next_note_ids: [],
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
          image_id: 'img-del',
        },
      ],
      decks: [],
      revision: null,
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    await imageStore.save('img-del', new Blob(['img']))

    await createRoot(async (dispose) => {
      try {
        const store = createWorkspacesStore({
          snapshotStore,
          imageStore,
        })

        await store.updateWorkspace('locala', {
          id: 'localrenamed',
          name: 'Local Renamed',
          byosConfig: getLocalDefaultByosConfig(),
        })
        expect(
          await snapshotStore.load(getLocalSnapshotKey('locala')),
        ).toBeNull()
        const moved = await snapshotStore.load(
          getLocalSnapshotKey('localrenamed'),
        )
        expect(moved?.notes.map((n) => n.id)).toEqual(['n1'])

        await store.deleteWorkspace('localrenamed')
        expect(
          await snapshotStore.load(getLocalSnapshotKey('localrenamed')),
        ).toBeNull()
        expect(await imageStore.get('img-del')).toBeNull()
      } finally {
        dispose()
      }
    })
  })

  it('localStorage 書き込み失敗時は初期化エラーを公開しつつメモリ上で継続し、再書き込みループを抑止する', async () => {
    const setItemMock = vi.fn(() => {
      throw new Error('QuotaExceededError')
    })
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: setItemMock,
      removeItem: vi.fn(),
    })

    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createWorkspacesStore({
        snapshotStore,
        imageStore,
      })
    })
    try {
      expect(store.workspaceStorageError()).toMatch(
        /Failed to save workspace settings|ブラウザストレージへの Workspace 設定の保存に失敗/,
      )
      expect(store.workspaceError()).toBeNull()
      // 初期化時の最初の書き込み失敗で以降をスキップするため 1 回のみ呼ばれる
      expect(setItemMock).toHaveBeenCalledTimes(1)

      // メモリ上の操作は継続でき、再書き込みは抑止される
      const created = await store.createWorkspace({ name: 'Memory Only' })
      flush()
      expect(store.workspaces().some((w) => w.id === created.id)).toBe(true)
      expect(store.activeWorkspaceId()).toBe(created.id)
      expect(setItemMock).toHaveBeenCalledTimes(1)

      // reloadWorkspaces でも書き込みが再発しない
      await store.reloadWorkspaces()
      flush()
      expect(setItemMock).toHaveBeenCalledTimes(1)

      // 通知 dismiss 相当でクリアできる
      store.setWorkspaceStorageError(null)
      flush()
      expect(store.workspaceStorageError()).toBeNull()
    } finally {
      dispose()
    }
  })

  it('updateWorkspace での ID 変更時に workspacePrefs を新 ID へ移行し、deleteWorkspace 時に削除する', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createWorkspacesStore({
        snapshotStore,
        imageStore,
      })
    })
    try {
      const ws = await store.createWorkspace({
        id: 'wsold1',
        name: 'Old WS',
      })
      flush()

      saveWorkspacePrefs(ws.id, {
        sortBy: 'created_at_asc',
        bundleChains: false,
        layoutMode: 'single',
        autoSync: false,
      })

      await store.updateWorkspace(ws.id, {
        id: 'wsnew1',
        name: 'New WS',
      })
      flush()

      expect(localStorage.getItem(getWorkspacePrefsStorageKey('wsold1'))).toBe(
        null,
      )
      expect(loadWorkspacePrefs('wsnew1')).toEqual({
        sortBy: 'created_at_asc',
        bundleChains: false,
        layoutMode: 'single',
        autoSync: false,
      })

      await store.deleteWorkspace('wsnew1')
      flush()

      expect(localStorage.getItem(getWorkspacePrefsStorageKey('wsnew1'))).toBe(
        null,
      )
    } finally {
      dispose()
    }
  })

  it('updateWorkspaceAccent と applyRemoteWorkspaceMeta で accent を更新・同期できる', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createWorkspacesStore({
        snapshotStore,
        imageStore,
      })
    })
    try {
      const ws = await store.createWorkspace({
        id: 'wsacc1',
        name: 'Accent WS',
      })
      flush()

      await store.updateWorkspaceAccent(ws.id, 'purple')
      flush()
      expect(store.activeWorkspace().accent).toBe('purple')

      // 既定色 red に戻すと accent プロパティは削除される
      await store.updateWorkspaceAccent(ws.id, 'red')
      flush()
      expect(store.activeWorkspace().accent).toBeUndefined()

      // リモートメタ適用で accent が反映される
      store.applyRemoteWorkspaceMeta(ws.id, {
        id: ws.id,
        name: ws.name,
        accent: 'blue',
      })
      flush()
      expect(store.activeWorkspace().accent).toBe('blue')
      expect(hasWorkspaceRemoteMetaChanged(ws, store.activeWorkspace())).toBe(
        true,
      )
    } finally {
      dispose()
    }
  })

  it('createWorkspace / updateWorkspace で accent を指定・維持し、認証済みリモート WS の updateWorkspaceAccent でスナップショットに hasPendingChanges を記録する', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createWorkspacesStore({
        snapshotStore,
        imageStore,
        isRemoteWorkspaceAuthenticated: () => true,
      })
    })
    try {
      const remoteConfig: ByosConfig = {
        ...getLocalDefaultByosConfig(),
        mode: 'remote',
        provider: 's3',
        s3Endpoint: 'https://s3.mock.local',
        s3Region: 'ap-northeast-1',
        s3Bucket: 'test-bucket',
        s3AccessKeyId: 'AKIA',
        s3SecretAccessKey: 'SECRET',
      }
      const ws = await store.createWorkspace({
        id: 'wsrem1',
        name: 'Remote Accent WS',
        accent: 'green',
        byosConfig: remoteConfig,
      })
      flush()
      expect(ws.accent).toBe('green')

      // updateWorkspace で accent を省略した場合は既存値を維持する
      const renamed = await store.updateWorkspace(ws.id, {
        id: ws.id,
        name: 'Remote Accent Renamed',
      })
      flush()
      expect(renamed.accent).toBe('green')

      const snapKey = getByosSnapshotKey(
        remoteConfig,
        getWorkspaceSyncFilePath(renamed),
      )
      await snapshotStore.save(snapKey, {
        revision: 'etag-1',
        hasPendingChanges: false,
        updatedAt: '2026-12-01T00:00:00.000Z',
        workspace: { id: renamed.id, name: renamed.name, accent: 'green' },
        notes: [],
        decks: [],
      })

      // 変更なし・存在しない ID は null を返す
      expect(await store.updateWorkspaceAccent(ws.id, 'green')).toBeNull()
      expect(await store.updateWorkspaceAccent('missing-ws', 'blue')).toBeNull()

      const updated = await store.updateWorkspaceAccent(ws.id, 'amber')
      flush()
      expect(updated?.accent).toBe('amber')

      const savedSnap = await snapshotStore.load(snapKey)
      expect(savedSnap?.hasPendingChanges).toBe(true)
      expect(savedSnap?.baseRevision).toBe('etag-1')
      expect(savedSnap?.workspace?.accent).toBe('amber')
    } finally {
      dispose()
    }
  })

  it('表示メタ情報のみの更新では activeByosConfig の参照を維持し、接続設定変更時は別参照へ切り替わる', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createWorkspacesStore({
        snapshotStore,
        imageStore,
        isRemoteWorkspaceAuthenticated: () => true,
      })
    })
    try {
      const remoteConfig: ByosConfig = {
        ...getLocalDefaultByosConfig(),
        mode: 'remote',
        provider: 'gitlab',
        gitlabUrl: 'https://gitlab.example.com',
        projectId: 'group/notes',
        branch: 'main',
        clientId: 'client-1',
      }
      const ws = await store.createWorkspace({
        id: 'wsstable1',
        name: 'Stable WS',
        byosConfig: remoteConfig,
      })
      flush()
      const initialConfigRef = store.activeByosConfig()

      // accent のみ更新
      await store.updateWorkspaceAccent(ws.id, 'blue')
      flush()
      expect(store.activeByosConfig()).toBe(initialConfigRef)

      // name / icon / 表示設定のみ更新
      await store.updateWorkspace(ws.id, {
        id: ws.id,
        name: 'Stable WS Renamed',
        icon: 'code',
        accent: 'blue',
        showNoteDate: true,
        noteDateFormat: 'yyyy-MM-dd',
        focusNoteDateFormat: 'yyyy-MM-dd HH:mm',
        readOnlySortBy: 'created_at_asc',
      })
      flush()
      expect(store.activeByosConfig()).toBe(initialConfigRef)

      // applyRemoteWorkspaceMeta でリモートメタ情報のみ更新
      store.applyRemoteWorkspaceMeta(ws.id, {
        id: ws.id,
        name: 'Stable WS Remote',
        icon: 'globe',
        accent: 'purple',
        showNoteDate: false,
      })
      flush()
      expect(store.activeByosConfig()).toBe(initialConfigRef)

      // 接続設定が変わった場合は新しい参照へ切り替わる
      store.updateWorkspaceByosConfig(ws.id, {
        ...remoteConfig,
        branch: 'develop',
      })
      flush()
      const nextConfigRef = store.activeByosConfig()
      expect(nextConfigRef).not.toBe(initialConfigRef)
      expect(nextConfigRef.branch).toBe('develop')
    } finally {
      dispose()
    }
  })
})
