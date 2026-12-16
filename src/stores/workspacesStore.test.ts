import { createRoot } from 'solid-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocalDefaultByosConfig } from '../byos'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import { createWorkspacesStore } from './workspacesStore'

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

  it('ワークスペースごとに異なる BYOS 設定を localStorage に保存し切り替えられる', async () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    await createRoot(async (dispose) => {
      const store = createWorkspacesStore({
        snapshotStore,
        imageStore,
      })

      expect(store.activeByosConfig().mode).toBe('local')
      const initialId = store.activeWorkspaceId()

      const remoteWs = await store.createWorkspace({
        id: 'ws-gitlab',
        name: 'GitLab WS',
        byosConfig: {
          ...getLocalDefaultByosConfig(),
          mode: 'remote',
          provider: 'gitlab',
          gitlabUrl: 'https://gitlab.example.com',
          projectId: 'group/notes',
          filePath: 'notes.json',
        },
      })

      expect(remoteWs.byosConfig?.mode).toBe('remote')
      expect(store.activeWorkspaceId()).toBe('ws-gitlab')
      expect(store.activeByosConfig().provider).toBe('gitlab')
      expect(store.activeByosConfig().projectId).toBe('group/notes')

      store.selectWorkspace(initialId)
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

      expect(store.activeByosConfig().mode).toBe('remote')
      expect(store.activeByosConfig().provider).toBe('s3')
      expect(store.activeByosConfig().s3Bucket).toBe('my-bucket')
      dispose()
    })

    // 別インスタンスで再読込しても localStorage から復元される
    createRoot((dispose) => {
      const reloaded = createWorkspacesStore({
        snapshotStore,
        imageStore,
      })
      expect(reloaded.workspaces().some((w) => w.id === 'ws-gitlab')).toBe(true)
      expect(reloaded.activeWorkspaceId()).not.toBe('ws-gitlab')
      expect(reloaded.activeByosConfig().provider).toBe('s3')
      expect(reloaded.activeByosConfig().s3AccessKeyId).toBe('AKIA123')
      dispose()
    })
  })

  it('publicWorkspaceConfig が指定されている場合は初期ワークスペースに公開設定を適用する', () => {
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()

    createRoot((dispose) => {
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
      dispose()
    })
  })
})
