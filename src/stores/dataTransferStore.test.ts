import { createRoot, flush } from 'solid-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from '../byos'
import { createLocalizedError, type ImportedData } from '../domain'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import { createDataTransferStore } from './dataTransferStore'

const {
  mockRestoreImportedDataToLocal,
  mockPushImportedDataToRemote,
  mockCollectOrphanedImages,
  mockBuildWorkspaceJsonGzExport,
  mockExportAllWorkspacesJsonGz,
  mockSaveExportFile,
  mockSaveExportFilesBatch,
  mockIsGzipBuffer,
  mockParseImportedWorkspaceJson,
  mockParseImportedWorkspaceJsonGz,
} = vi.hoisted(() => ({
  mockRestoreImportedDataToLocal: vi.fn().mockResolvedValue(undefined),
  mockPushImportedDataToRemote: vi.fn(),
  mockCollectOrphanedImages: vi.fn().mockResolvedValue(undefined),
  mockBuildWorkspaceJsonGzExport: vi.fn(),
  mockExportAllWorkspacesJsonGz: vi.fn().mockResolvedValue([]),
  mockSaveExportFile: vi.fn().mockResolvedValue(undefined),
  mockSaveExportFilesBatch: vi.fn().mockResolvedValue(undefined),
  mockIsGzipBuffer: vi.fn().mockReturnValue(false),
  mockParseImportedWorkspaceJson: vi.fn(),
  mockParseImportedWorkspaceJsonGz: vi.fn(),
}))

vi.mock('../repositories/dataTransfer', () => ({
  restoreImportedDataToLocal: mockRestoreImportedDataToLocal,
  pushImportedDataToRemote: mockPushImportedDataToRemote,
  buildWorkspaceJsonGzExport: mockBuildWorkspaceJsonGzExport,
  exportAllWorkspacesJsonGz: mockExportAllWorkspacesJsonGz,
  isGzipBuffer: mockIsGzipBuffer,
  parseImportedWorkspaceJson: mockParseImportedWorkspaceJson,
  parseImportedWorkspaceJsonGz: mockParseImportedWorkspaceJsonGz,
}))

vi.mock('../storage/fileExport', () => ({
  saveExportFile: mockSaveExportFile,
  saveExportFilesBatch: mockSaveExportFilesBatch,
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
          pushPersistentNotification: vi.fn(),
          clearNotificationByKey: vi.fn(),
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
          pushPersistentNotification: vi.fn(),
          clearNotificationByKey: vi.fn(),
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
          pushPersistentNotification: vi.fn(),
          clearNotificationByKey: vi.fn(),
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

  it('単体エクスポートと全件エクスポートで isExporting を共有し排他制御する', async () => {
    let resolveSingle!: (blob: Blob) => void
    mockBuildWorkspaceJsonGzExport.mockImplementation(
      () =>
        new Promise<Blob>((resolve) => {
          resolveSingle = resolve
        }),
    )
    mockExportAllWorkspacesJsonGz.mockResolvedValue([])

    let store!: ReturnType<typeof createDataTransferStore>
    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      store = createDataTransferStore({
        activeWorkspaceId: () => 'ws-a',
        activeWorkspace: () => wsA,
        workspaces: () => [wsA, wsB],
        notes: () => [],
        decks: () => [],
        getImageBlob: async () => null,
        byosConfig: () => getDefaultByosConfig(),
        snapshotStore: new InMemorySnapshotStore(),
        imageStore: new InMemoryImageStore(),
        getValidToken: async () => null,
        switchToLocalMode: vi.fn(),
        selectWorkspace: vi.fn(),
        reloadWorkspaces: vi.fn(async () => undefined),
        reload: vi.fn(async () => undefined),
        onImportCompleted: vi.fn(),
        pushPersistentNotification: vi.fn(),
        clearNotificationByKey: vi.fn(),
      })
    })

    try {
      expect(store.isExporting()).toBe(false)
      const singlePromise = store.handleExportWorkspaceJsonGz()
      // flush 前でも同期フラグで二重実行を抑止できること
      await store.handleExportAllWorkspacesJsonGz()
      await store.handleExportWorkspaceJsonGz()
      flush()
      expect(store.isExporting()).toBe(true)
      expect(mockExportAllWorkspacesJsonGz).not.toHaveBeenCalled()
      await vi.waitFor(() => {
        expect(mockBuildWorkspaceJsonGzExport).toHaveBeenCalledTimes(1)
      })

      resolveSingle(new Blob(['ok']))
      await singlePromise
      flush()
      expect(store.isExporting()).toBe(false)
      expect(mockSaveExportFile).toHaveBeenCalledTimes(1)
    } finally {
      dispose()
    }
  })

  it('エクスポート失敗時はエラーを再 throw しつつ isExporting を false へ戻す', async () => {
    const boom = new Error('export boom')
    mockExportAllWorkspacesJsonGz.mockRejectedValueOnce(boom)

    let store!: ReturnType<typeof createDataTransferStore>
    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      store = createDataTransferStore({
        activeWorkspaceId: () => 'ws-a',
        activeWorkspace: () => wsA,
        workspaces: () => [wsA],
        notes: () => [],
        decks: () => [],
        getImageBlob: async () => null,
        byosConfig: () => getDefaultByosConfig(),
        snapshotStore: new InMemorySnapshotStore(),
        imageStore: new InMemoryImageStore(),
        getValidToken: async () => null,
        switchToLocalMode: vi.fn(),
        selectWorkspace: vi.fn(),
        reloadWorkspaces: vi.fn(async () => undefined),
        reload: vi.fn(async () => undefined),
        onImportCompleted: vi.fn(),
        pushPersistentNotification: vi.fn(),
        clearNotificationByKey: vi.fn(),
      })
    })

    try {
      await expect(store.handleExportAllWorkspacesJsonGz()).rejects.toThrow(
        'export boom',
      )
      expect(store.isExporting()).toBe(false)
    } finally {
      dispose()
    }
  })

  it('reportImportError はロケールに応じて常駐通知(import-error)を押し、未知例外はフォールバックする', () => {
    const pushPersistentNotification = vi.fn()
    const clearNotificationByKey = vi.fn()
    let store!: ReturnType<typeof createDataTransferStore>
    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      store = createDataTransferStore({
        activeWorkspaceId: () => 'ws-a',
        activeWorkspace: () => wsA,
        workspaces: () => [wsA],
        notes: () => [],
        decks: () => [],
        getImageBlob: async () => null,
        byosConfig: () => getDefaultByosConfig(),
        snapshotStore: new InMemorySnapshotStore(),
        imageStore: new InMemoryImageStore(),
        locale: () => 'ja',
        getValidToken: async () => null,
        switchToLocalMode: vi.fn(),
        selectWorkspace: vi.fn(),
        reloadWorkspaces: vi.fn(async () => undefined),
        reload: vi.fn(async () => undefined),
        onImportCompleted: vi.fn(),
        pushPersistentNotification,
        clearNotificationByKey,
      })
    })

    try {
      store.reportImportError(
        createLocalizedError({
          en: 'Import file exceeds the 100 MB limit',
          ja: 'インポートファイルがサイズ上限（100 MB）を超えています',
        }),
      )
      expect(pushPersistentNotification).toHaveBeenNthCalledWith(1, {
        key: 'import-error',
        message: 'インポートファイルがサイズ上限（100 MB）を超えています',
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })

      store.reportImportError('UNKNOWN_CODE')
      expect(pushPersistentNotification).toHaveBeenNthCalledWith(2, {
        key: 'import-error',
        message: 'インポートファイルの読み込みに失敗しました',
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })
    } finally {
      dispose()
    }
  })

  it('handleConfirmImport は失敗時に常駐通知(import-error)を押し、成功時に clearNotificationByKey(import-error) を呼ぶ', async () => {
    const pushPersistentNotification = vi.fn()
    const clearNotificationByKey = vi.fn()
    let store!: ReturnType<typeof createDataTransferStore>
    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      store = createDataTransferStore({
        activeWorkspaceId: () => 'ws-a',
        activeWorkspace: () => wsA,
        workspaces: () => [wsA],
        notes: () => [],
        decks: () => [],
        getImageBlob: async () => null,
        byosConfig: () => getDefaultByosConfig(),
        snapshotStore: new InMemorySnapshotStore(),
        imageStore: new InMemoryImageStore(),
        locale: () => 'ja',
        getValidToken: async () => null,
        switchToLocalMode: vi.fn(),
        selectWorkspace: vi.fn(),
        reloadWorkspaces: vi.fn(async () => undefined),
        reload: vi.fn(async () => undefined),
        onImportCompleted: vi.fn(),
        pushPersistentNotification,
        clearNotificationByKey,
      })
    })

    try {
      const jsonFile = new File(['{}'], 'ws-a.json', {
        type: 'application/json',
      })
      mockIsGzipBuffer.mockReturnValue(false)
      mockParseImportedWorkspaceJson.mockReturnValue(createImportedData(wsA))

      mockRestoreImportedDataToLocal.mockRejectedValueOnce(
        new Error('write failed'),
      )
      await store.handleSelectImportFile(jsonFile)
      await store.handleConfirmImport('local')
      expect(pushPersistentNotification).toHaveBeenCalledWith({
        key: 'import-error',
        message: 'write failed',
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })
      expect(clearNotificationByKey).not.toHaveBeenCalled()

      mockRestoreImportedDataToLocal.mockResolvedValueOnce(undefined)
      await store.handleSelectImportFile(jsonFile)
      await store.handleConfirmImport('local')
      expect(clearNotificationByKey).toHaveBeenCalledWith('import-error')
    } finally {
      dispose()
    }
  })
})
