import { createSignal, type Accessor } from 'solid-js'
import type { ByosConfig } from '../byos'
import {
  DEFAULT_LOCALE,
  resolveLocalizedErrorMessage,
  type ImportedData,
  type Locale,
} from '../domain'
import { collectOrphanedImages } from '../repositories/protectedImages'
import { saveExportFile, saveExportFilesBatch } from '../storage/fileExport'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { Deck, Note, WorkspaceMeta } from '../types'
import type { PushPersistentNotificationOptions } from './notificationsStore'

export const IMPORT_ERROR_NOTIFICATION_KEY = 'import-error'

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '')
}

export interface CreateDataTransferStoreOptions {
  workspaces: Accessor<WorkspaceMeta[]>
  activeWorkspace: Accessor<WorkspaceMeta>
  activeWorkspaceId: Accessor<string>
  notes: Accessor<Note[]>
  decks: Accessor<Deck[]>
  getImageBlob: (imageId: string) => Promise<Blob | null>
  byosConfig: Accessor<ByosConfig>
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  locale?: Accessor<Locale>
  getValidToken: () => Promise<string | null>
  selectWorkspace: (workspaceId: string) => void
  switchToLocalMode: () => void
  reloadWorkspaces: () => Promise<void>
  reload: () => Promise<void>
  onImportCompleted: () => void
  pushPersistentNotification: (
    options: PushPersistentNotificationOptions,
  ) => void
  clearNotificationByKey: (key: string) => void
}

/**
 * ワークスペース単体 .json.gz のエクスポート（単体／全件順次）とインポート復元を管理するストア。
 */
export function createDataTransferStore(
  options: CreateDataTransferStoreOptions,
) {
  const [pendingImport, setPendingImport] = createSignal<ImportedData | null>(
    null,
  )
  const [isImporting, setIsImporting] = createSignal(false)
  const [isExporting, setIsExporting] = createSignal(false)
  let exportInFlight = false

  const handleExportWorkspaceJsonGz = async () => {
    if (exportInFlight || isExporting()) return
    exportInFlight = true
    setIsExporting(true)
    try {
      const ws = options.activeWorkspace()
      const { buildWorkspaceJsonGzExport } =
        await import('../repositories/dataTransfer')
      const blob = await buildWorkspaceJsonGzExport({
        workspace: ws,
        notes: options.notes(),
        decks: options.decks(),
        getImageBlob: options.getImageBlob,
      })
      await saveExportFile(blob, `fragmenta-${ws.id}-${getDateStamp()}.json.gz`)
    } finally {
      exportInFlight = false
      setIsExporting(false)
    }
  }

  const handleExportAllWorkspacesJsonGz = async () => {
    if (exportInFlight || isExporting()) return
    exportInFlight = true
    setIsExporting(true)
    try {
      const { exportAllWorkspacesJsonGz } =
        await import('../repositories/dataTransfer')
      const files = await exportAllWorkspacesJsonGz({
        workspaces: options.workspaces(),
        activeWorkspaceId: options.activeWorkspaceId(),
        activeData: {
          notes: options.notes(),
          decks: options.decks(),
        },
        getActiveImageBlob: options.getImageBlob,
        byosConfig: options.byosConfig(),
        snapshotStore: options.snapshotStore,
        imageStore: options.imageStore,
        getValidToken: options.getValidToken,
      })
      const dateStamp = getDateStamp()
      await saveExportFilesBatch(files, dateStamp)
    } finally {
      exportInFlight = false
      setIsExporting(false)
    }
  }

  const reportImportError = (err: unknown) => {
    options.pushPersistentNotification({
      key: IMPORT_ERROR_NOTIFICATION_KEY,
      message: resolveLocalizedErrorMessage(
        err,
        options.locale?.() ?? DEFAULT_LOCALE,
        {
          en: 'Failed to read import file',
          ja: 'インポートファイルの読み込みに失敗しました',
        },
      ),
      variant: 'error',
      dismissible: true,
      repeatToastOnUnchanged: true,
    })
  }

  const handleSelectImportFile = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer()
      const {
        isGzipBuffer,
        parseImportedWorkspaceJson,
        parseImportedWorkspaceJsonGz,
      } = await import('../repositories/dataTransfer')
      if (isGzipBuffer(buffer) || file.name.toLowerCase().endsWith('.gz')) {
        const parsed = await parseImportedWorkspaceJsonGz(buffer)
        setPendingImport(parsed)
      } else {
        const text = new TextDecoder().decode(buffer)
        const parsed = parseImportedWorkspaceJson(text)
        setPendingImport(parsed)
      }
    } catch (err) {
      reportImportError(err)
    }
  }

  const handleImportData = async (
    data: ImportedData,
    target: 'local' | 'remote' = 'local',
  ) => {
    const config = options.byosConfig()
    const { pushImportedDataToRemote, restoreImportedDataToLocal } =
      await import('../repositories/dataTransfer')
    if (target === 'remote') {
      const nextActiveId = await pushImportedDataToRemote({
        data,
        byosConfig: config,
        snapshotStore: options.snapshotStore,
        imageStore: options.imageStore,
        getValidToken: options.getValidToken,
      })
      await options.reloadWorkspaces()
      options.selectWorkspace(nextActiveId)
      options.onImportCompleted()
      await options.reload()
      await collectOrphanedImages({
        imageStore: options.imageStore,
        workspaces: options.workspaces(),
        activeWorkspaceId: nextActiveId,
        byosConfig: config,
        snapshotStore: options.snapshotStore,
      }).catch(() => undefined)
      return
    }

    const wasByos = config.mode === 'remote'
    const isSameWorkspace =
      data.workspace.meta.id === options.activeWorkspaceId()
    if (wasByos && isSameWorkspace) {
      // アクティブと同一 ID へのローカル復元時のみ、現在の連携を解除する
      options.switchToLocalMode()
    }

    await restoreImportedDataToLocal({
      data,
      snapshotStore: options.snapshotStore,
      imageStore: options.imageStore,
    })
    await options.reloadWorkspaces()
    const nextActiveId = data.workspace.meta.id
    options.selectWorkspace(nextActiveId)
    options.onImportCompleted()
    await options.reload()
    await collectOrphanedImages({
      imageStore: options.imageStore,
      workspaces: options.workspaces(),
      activeWorkspaceId: nextActiveId,
      byosConfig: options.byosConfig(),
      snapshotStore: options.snapshotStore,
    }).catch(() => undefined)
  }

  const handleConfirmImport = async (target: 'local' | 'remote') => {
    const current = pendingImport()
    if (!current || isImporting()) return
    setIsImporting(true)
    try {
      await handleImportData(current, target)
      options.clearNotificationByKey(IMPORT_ERROR_NOTIFICATION_KEY)
      setPendingImport(null)
    } catch (err) {
      options.pushPersistentNotification({
        key: IMPORT_ERROR_NOTIFICATION_KEY,
        message: resolveLocalizedErrorMessage(
          err,
          options.locale?.() ?? DEFAULT_LOCALE,
          {
            en: 'Failed to import data',
            ja: 'データのインポートに失敗しました',
          },
        ),
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })
      setPendingImport(null)
    } finally {
      setIsImporting(false)
    }
  }

  const cancelPendingImport = () => {
    if (!isImporting()) {
      setPendingImport(null)
    }
  }

  return {
    pendingImport,
    isImporting,
    isExporting,
    handleExportWorkspaceJsonGz,
    handleExportAllWorkspacesJsonGz,
    handleSelectImportFile,
    handleConfirmImport,
    handleImportData,
    cancelPendingImport,
    reportImportError,
  }
}

export type DataTransferStore = ReturnType<typeof createDataTransferStore>
