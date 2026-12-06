import { useCallback, useState } from 'react'
import type { ByosConfig } from '../byos'
import {
  buildWorkspaceJsonExport,
  parseImportedRepositoryZip,
  parseImportedWorkspaceJson,
  type ImportedData,
} from '../domain'
import {
  collectOrphanedImages,
  exportRepositoryZipBlob,
  pushImportedDataToRemote,
  restoreImportedDataToLocal,
} from '../repositories'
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

export interface UseDataTransferOptions {
  workspaces: WorkspaceMeta[]
  activeWorkspace: WorkspaceMeta
  activeWorkspaceId: string
  notes: Note[]
  tagConfigs: TagConfig[]
  decks: Deck[]
  getImageBlob: (imageId: string) => Promise<Blob | null>
  byosConfig: ByosConfig
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  getValidToken: () => Promise<string | null>
  selectWorkspace: (workspaceId: string) => void
  switchToLocalMode: () => void
  reloadWorkspaces: () => Promise<void>
  reload: () => Promise<void>
  onImportCompleted: () => void
}

/**
 * ワークスペース単体 JSON / 全リポジトリ ZIP のエクスポートとインポート復元を管理するフック。
 */
export function useDataTransfer({
  workspaces,
  activeWorkspace,
  activeWorkspaceId,
  notes,
  tagConfigs,
  decks,
  getImageBlob,
  byosConfig,
  snapshotStore,
  imageStore,
  getValidToken,
  selectWorkspace,
  switchToLocalMode,
  reloadWorkspaces,
  reload,
  onImportCompleted,
}: UseDataTransferOptions) {
  const [pendingImport, setPendingImport] = useState<ImportedData | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)

  const handleExportWorkspaceJson = useCallback(async () => {
    const json = await buildWorkspaceJsonExport({
      workspace: activeWorkspace,
      notes,
      tagConfigs,
      decks,
      getImageBlob,
    })
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    triggerDownload(
      blob,
      `fragmenta-${activeWorkspace.id}-${getDateStamp()}.json`,
    )
  }, [activeWorkspace, notes, tagConfigs, decks, getImageBlob])

  const handleExportRepositoryZip = useCallback(async () => {
    const blob = await exportRepositoryZipBlob({
      workspaces,
      activeWorkspaceId,
      activeData: { notes, tagConfigs, decks },
      getActiveImageBlob: getImageBlob,
      byosConfig,
      snapshotStore,
      imageStore,
      getValidToken,
    })
    triggerDownload(blob, `fragmenta-backup-${getDateStamp()}.zip`)
  }, [
    workspaces,
    activeWorkspaceId,
    notes,
    tagConfigs,
    decks,
    getImageBlob,
    byosConfig,
    snapshotStore,
    imageStore,
    getValidToken,
  ])

  const handleSelectImportFile = useCallback(async (file: File) => {
    setImportError(null)
    try {
      const lowerName = file.name.toLowerCase()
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
        err instanceof Error
          ? err.message
          : 'インポートファイルの読み込みに失敗しました',
      )
    }
  }, [])

  const handleImportData = useCallback(
    async (data: ImportedData, target: 'local' | 'remote' = 'local') => {
      if (target === 'remote') {
        const nextActiveId = await pushImportedDataToRemote({
          data,
          byosConfig,
          snapshotStore,
          imageStore,
          getValidToken,
        })
        selectWorkspace(nextActiveId)
        onImportCompleted()
        await reloadWorkspaces()
        await reload()
        await collectOrphanedImages({
          imageStore,
          workspaces:
            data.kind === 'repository'
              ? data.workspaces.map((w) => w.meta)
              : workspaces,
          activeWorkspaceId: nextActiveId,
          byosConfig,
          snapshotStore,
        }).catch(() => undefined)
        return
      }

      const wasByos = byosConfig.mode === 'remote'
      if (wasByos) {
        switchToLocalMode()
      }

      await restoreImportedDataToLocal({ data, imageStore })
      onImportCompleted()
      const nextWorkspaces =
        data.kind === 'repository'
          ? data.workspaces.map((w) => w.meta)
          : workspaces
      const nextActiveId =
        data.kind === 'repository'
          ? data.workspaces[0].meta.id
          : data.workspace.meta.id
      await collectOrphanedImages({
        imageStore,
        workspaces: nextWorkspaces,
        activeWorkspaceId: nextActiveId,
        byosConfig: wasByos ? { ...byosConfig, mode: 'local' } : byosConfig,
        snapshotStore,
      }).catch(() => undefined)

      if (!wasByos) {
        await reloadWorkspaces()
        await reload()
      }
    },
    [
      byosConfig,
      workspaces,
      snapshotStore,
      imageStore,
      getValidToken,
      selectWorkspace,
      onImportCompleted,
      reloadWorkspaces,
      reload,
      switchToLocalMode,
    ],
  )

  const handleConfirmImport = useCallback(
    async (target: 'local' | 'remote') => {
      if (!pendingImport || isImporting) return
      setIsImporting(true)
      setImportError(null)
      try {
        await handleImportData(pendingImport, target)
        setPendingImport(null)
      } catch (err) {
        setImportError(
          err instanceof Error
            ? err.message
            : 'データのインポートに失敗しました',
        )
        setPendingImport(null)
      } finally {
        setIsImporting(false)
      }
    },
    [pendingImport, isImporting, handleImportData],
  )

  const cancelPendingImport = useCallback(() => {
    if (!isImporting) {
      setPendingImport(null)
    }
  }, [isImporting])

  const clearImportError = useCallback(() => {
    setImportError(null)
  }, [])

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
