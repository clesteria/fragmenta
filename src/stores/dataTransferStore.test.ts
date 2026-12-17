import { createRoot } from 'solid-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from '../byos'
import type { ImportedData } from '../domain'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import { createDataTransferStore } from './dataTransferStore'

const {
  mockRestoreImportedDataToLocal,
  mockPushImportedDataToRemote,
  mockCollectOrphanedImages,
} = vi.hoisted(() => ({
  mockRestoreImportedDataToLocal: vi.fn().mockResolvedValue(undefined),
  mockPushImportedDataToRemote: vi.fn(),
  mockCollectOrphanedImages: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../repositories/dataTransfer', () => ({
  restoreImportedDataToLocal: mockRestoreImportedDataToLocal,
  pushImportedDataToRemote: mockPushImportedDataToRemote,
  exportAllWorkspacesJsonGz: vi.fn().mockResolvedValue([]),
}))

vi.mock('../repositories/protectedImages', () => ({
  collectOrphanedImages: mockCollectOrphanedImages,
}))

const wsA: WorkspaceMeta = {
  id: 'ws-a',
  name: 'Workspace A',
  syncFilePath: 'data/ws-a.json',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const wsB: WorkspaceMeta = {
  id: 'ws-b',
  name: 'Workspace B',
  syncFilePath: 'data/ws-b.json',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

function createImportedData(meta: WorkspaceMeta): ImportedData {
  return {
    kind: 'workspace',
    workspace: {
      meta,
      notes: [],
      tagConfigs: [],
      decks: [],
      images: [],
    },
  }
}

describe('createDataTransferStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('リモート連携中に別 ID をローカルインポートしても switchToLocalMode を呼ばない', async () => {
    const remoteConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 's3',
    }
    const callOrder: string[] = []
    const switchToLocalMode = vi.fn(() => callOrder.push('switchToLocalMode'))
    const reloadWorkspaces = vi.fn(async () => {
      callOrder.push('reloadWorkspaces')
    })
    const selectWorkspace = vi.fn((id: string) => {
      callOrder.push(`selectWorkspace:${id}`)
    })
    const reload = vi.fn(async () => {
      callOrder.push('reload')
    })
    mockRestoreImportedDataToLocal.mockImplementation(async () => {
      callOrder.push('restoreImportedDataToLocal')
    })

    await createRoot(async (dispose) => {
      try {
        const store = createDataTransferStore({
          activeWorkspaceId: () => 'ws-a',
          activeWorkspace: () => wsA,
          workspaces: () => [wsA, wsB],
          notes: () => [],
          tagConfigs: () => [],
          decks: () => [],
          getImageBlob: async () => null,
          byosConfig: () => remoteConfig,
          snapshotStore: new InMemorySnapshotStore(),
          imageStore: new InMemoryImageStore(),
          getValidToken: async () => 'token',
          switchToLocalMode,
          selectWorkspace,
          reloadWorkspaces,
          reload,
          onImportCompleted: vi.fn(),
        })

        await store.handleImportData(createImportedData(wsB), 'local')

        expect(switchToLocalMode).not.toHaveBeenCalled()
        expect(callOrder).toEqual([
          'restoreImportedDataToLocal',
          'reloadWorkspaces',
          'selectWorkspace:ws-b',
          'reload',
        ])
        expect(mockCollectOrphanedImages).toHaveBeenCalledTimes(1)
      } finally {
        dispose()
      }
    })
  })

  it('リモート連携中に同一 ID をローカルインポートした場合は switchToLocalMode を呼ぶ', async () => {
    const remoteConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 's3',
    }
    const switchToLocalMode = vi.fn()

    await createRoot(async (dispose) => {
      try {
        const store = createDataTransferStore({
          activeWorkspaceId: () => 'ws-a',
          activeWorkspace: () => wsA,
          workspaces: () => [wsA],
          notes: () => [],
          tagConfigs: () => [],
          decks: () => [],
          getImageBlob: async () => null,
          byosConfig: () => remoteConfig,
          snapshotStore: new InMemorySnapshotStore(),
          imageStore: new InMemoryImageStore(),
          getValidToken: async () => 'token',
          switchToLocalMode,
          selectWorkspace: vi.fn(),
          reloadWorkspaces: vi.fn(async () => undefined),
          reload: vi.fn(async () => undefined),
          onImportCompleted: vi.fn(),
        })

        await store.handleImportData(createImportedData(wsA), 'local')

        expect(switchToLocalMode).toHaveBeenCalledTimes(1)
      } finally {
        dispose()
      }
    })
  })

  it('リモートインポート時は reloadWorkspaces の後に selectWorkspace を呼ぶ', async () => {
    const remoteConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 's3',
    }
    const callOrder: string[] = []
    mockPushImportedDataToRemote.mockImplementation(async () => {
      callOrder.push('pushImportedDataToRemote')
      return 'ws-b'
    })
    const reloadWorkspaces = vi.fn(async () => {
      callOrder.push('reloadWorkspaces')
    })
    const selectWorkspace = vi.fn((id: string) => {
      callOrder.push(`selectWorkspace:${id}`)
    })
    const reload = vi.fn(async () => {
      callOrder.push('reload')
    })

    await createRoot(async (dispose) => {
      try {
        const store = createDataTransferStore({
          activeWorkspaceId: () => 'ws-a',
          activeWorkspace: () => wsA,
          workspaces: () => [wsA, wsB],
          notes: () => [],
          tagConfigs: () => [],
          decks: () => [],
          getImageBlob: async () => null,
          byosConfig: () => remoteConfig,
          snapshotStore: new InMemorySnapshotStore(),
          imageStore: new InMemoryImageStore(),
          getValidToken: async () => 'token',
          switchToLocalMode: vi.fn(),
          selectWorkspace,
          reloadWorkspaces,
          reload,
          onImportCompleted: vi.fn(),
        })

        await store.handleImportData(createImportedData(wsB), 'remote')

        expect(callOrder).toEqual([
          'pushImportedDataToRemote',
          'reloadWorkspaces',
          'selectWorkspace:ws-b',
          'reload',
        ])
        expect(mockCollectOrphanedImages).toHaveBeenCalledTimes(1)
      } finally {
        dispose()
      }
    })
  })
})
