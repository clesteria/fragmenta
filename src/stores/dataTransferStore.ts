import { createSignal, type Accessor } from 'solid-js'
import type { ByosConfig } from '../byos'
import {
  DEFAULT_LOCALE,
  resolveLocalizedErrorMessage,
  type ImportedData,
  type Locale,
} from '../domain'
import { collectOrphanedImages } from '../repositories/protectedImages'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { Deck, Note, TagConfig, WorkspaceMeta } from '../types'

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '')
}

export interface CreateDataTransferStoreOptions {
  workspaces: Accessor<WorkspaceMeta[]>
  activeWorkspace: Accessor<WorkspaceMeta>
  activeWorkspaceId: Accessor<string>
  notes: Accessor<Note[]>
  tagConfigs: Accessor<TagConfig[]>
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
}

/**
 * ワークスペース単体 JSON / 全リポジトリ ZIP のエクスポートとインポート復元を管理するストア。
 */
export function createDataTransferStore(
  options: CreateDataTransferStoreOptions,
) {
  const [pendingImport, setPendingImport] = createSignal<ImportedData | null>(
    null,
  )
  const [isImporting, setIsImporting] = createSignal(false)
  const [importError, setImportError] = createSignal<string | null>(null)

  const handleExportWorkspaceJson = async () => {
    const ws = options.activeWorkspace()
    const { buildWorkspaceJsonExport } = await import('../domain/export')
    const json = await buildWorkspaceJsonExport({
      workspace: ws,
      notes: options.notes(),
      tagConfigs: options.tagConfigs(),
      decks: options.decks(),
      getImageBlob: options.getImageBlob,
    })
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    triggerDownload(blob, `fragmenta-${ws.id}-${getDateStamp()}.json`)
  }

  const handleExportRepositoryZip = async () => {
    const { exportRepositoryZipBlob } =
      await import('../repositories/dataTransfer')
    const blob = await exportRepositoryZipBlob({
      workspaces: options.workspaces(),
      activeWorkspaceId: options.activeWorkspaceId(),
      activeData: {
        notes: options.notes(),
        tagConfigs: options.tagConfigs(),
        decks: options.decks(),
      },
      getActiveImageBlob: options.getImageBlob,
      byosConfig: options.byosConfig(),
      snapshotStore: options.snapshotStore,
      imageStore: options.imageStore,
      getValidToken: options.getValidToken,
    })
    triggerDownload(blob, `fragmenta-backup-${getDateStamp()}.zip`)
  }

  const handleSelectImportFile = async (file: File) => {
    setImportError(null)
    try {
      const lowerName = file.name.toLowerCase()
      const { parseImportedRepositoryZip, parseImportedWorkspaceJson } =
        await import('../domain/importData')
      if (lowerName.endsWith('.zip')) {
        const buffer = await file.arrayBuffer()
        const parsed = await parseImportedRepositoryZip(buffer)
        setPendingImport(parsed)
      } else {
        const text = await file.text()
        const parsed = parseImportedWorkspaceJson(text)
        setPendingImport(parsed)
      }
    } catch (err) {
      setImportError(
        resolveLocalizedErrorMessage(
          err,
          options.locale?.() ?? DEFAULT_LOCALE,
          {
            en: 'Failed to read import file',
            ja: 'インポートファイルの読み込みに失敗しました',
          },
        ),
      )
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
      options.selectWorkspace(nextActiveId)
      options.onImportCompleted()
      await options.reloadWorkspaces()
      await options.reload()
      await collectOrphanedImages({
        imageStore: options.imageStore,
        workspaces:
          data.kind === 'repository'
            ? data.workspaces.map((w) => w.meta)
            : options.workspaces(),
        activeWorkspaceId: nextActiveId,
        byosConfig: config,
        snapshotStore: options.snapshotStore,
      }).catch(() => undefined)
      return
    }

    const wasByos = config.mode === 'remote'
    if (wasByos) {
      options.switchToLocalMode()
    }

    await restoreImportedDataToLocal({ data, imageStore: options.imageStore })
    options.onImportCompleted()
    const nextWorkspaces =
      data.kind === 'repository'
        ? data.workspaces.map((w) => w.meta)
        : options.workspaces()
    const nextActiveId =
      data.kind === 'repository'
        ? data.workspaces[0].meta.id
        : data.workspace.meta.id
    await collectOrphanedImages({
      imageStore: options.imageStore,
      workspaces: nextWorkspaces,
      activeWorkspaceId: nextActiveId,
      byosConfig: wasByos ? { ...config, mode: 'local' } : config,
      snapshotStore: options.snapshotStore,
    }).catch(() => undefined)

    if (!wasByos) {
      await options.reloadWorkspaces()
      await options.reload()
    }
  }

  const handleConfirmImport = async (target: 'local' | 'remote') => {
    const current = pendingImport()
    if (!current || isImporting()) return
    setIsImporting(true)
    setImportError(null)
    try {
      await handleImportData(current, target)
      setPendingImport(null)
    } catch (err) {
      setImportError(
        resolveLocalizedErrorMessage(
          err,
          options.locale?.() ?? DEFAULT_LOCALE,
          {
            en: 'Failed to import data',
            ja: 'データのインポートに失敗しました',
          },
        ),
      )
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

  const clearImportError = () => {
    setImportError(null)
  }

  return {
    pendingImport,
    isImporting,
    importError,
    handleExportWorkspaceJson,
    handleExportRepositoryZip,
    handleSelectImportFile,
    handleConfirmImport,
    handleImportData,
    cancelPendingImport,
    clearImportError,
  }
}

export type DataTransferStore = ReturnType<typeof createDataTransferStore>
