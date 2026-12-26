import {
  blobToBase64,
  buildImageFilePath,
  createLocalizedError,
  serializeWorkspaceData,
  toExportedNotes,
  toWorkspaceRemoteMeta,
  type ImportedWorkspaceBundle,
} from '../domain'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import {
  getByosSnapshotKey,
  getWorkspaceSyncFilePath,
  type ByosConfig,
} from './config'
import type { BatchCommitAction, RemoteStorageProvider } from './remoteStorage'

/**
 * ワークスペースバンドル群を外部データストアおよびローカルスナップショットキャッシュへ反映する。
 */
export async function pushWorkspaceBundlesToRemote(options: {
  provider: RemoteStorageProvider
  token: string
  config: ByosConfig
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  bundles: ImportedWorkspaceBundle[]
  mode: 'replace_all' | 'upsert_single'
  commitMessage?: string
}): Promise<{ activeWorkspaceId: string }> {
  const { provider, token, config, snapshotStore, imageStore, bundles } =
    options

  if (bundles.length === 0) {
    throw createLocalizedError({
      en: 'No workspaces available to migrate',
      ja: '移行対象の Workspace がありません',
    })
  }

  const actions: BatchCommitAction[] = []

  for (const bundle of bundles) {
    const syncFilePath = getWorkspaceSyncFilePath(bundle.meta)

    const existingRaw = await provider.pullRawFile({
      filePath: syncFilePath,
      token,
    })
    const remoteDataExists = existingRaw.exists
    const remoteDataRevision = existingRaw.revision
    const remoteImageIdSet = new Set<string>()
    if (existingRaw.exists && existingRaw.content.trim()) {
      try {
        const pulled = await provider.pull({
          filePath: syncFilePath,
          token,
        })
        for (const n of pulled.notes) {
          if (n.image_id) remoteImageIdSet.add(n.image_id)
        }
      } catch {
        // 既存データ破損時は新規上書き扱い
      }
    }

    const nextImageIdSet = new Set<string>()
    for (const img of bundle.images) {
      nextImageIdSet.add(img.id)
      await imageStore.save(img.id, img.blob)
      const base64 = await blobToBase64(img.blob)
      actions.push({
        action: remoteImageIdSet.has(img.id) ? 'update' : 'create',
        filePath: buildImageFilePath(bundle.meta.id, img.id),
        content: base64,
        encoding: 'base64',
      })
    }

    for (const remoteImgId of remoteImageIdSet) {
      if (!nextImageIdSet.has(remoteImgId)) {
        actions.push({
          action: 'delete',
          filePath: buildImageFilePath(bundle.meta.id, remoteImgId),
        })
      }
    }

    const exportedNotes = toExportedNotes(bundle.notes)

    actions.push({
      action: remoteDataExists ? 'update' : 'create',
      filePath: syncFilePath,
      content: serializeWorkspaceData(
        exportedNotes,
        bundle.decks ?? [],
        toWorkspaceRemoteMeta(bundle.meta),
      ),
      lastCommitId: remoteDataRevision,
    })
  }

  const pushed = await provider.commitBatch({
    token,
    actions,
    commitMessage:
      options.commitMessage ??
      `fragmenta: import/migrate workspaces (${new Date().toISOString()})`,
  })

  // ローカルスナップショットキャッシュを更新する
  const nowIso = new Date().toISOString()
  for (const bundle of bundles) {
    const syncFilePath = getWorkspaceSyncFilePath(bundle.meta)
    const exportedNotes = toExportedNotes(bundle.notes)
    const syncedImageIds = bundle.images.map((img) => img.id)
    await snapshotStore.save(getByosSnapshotKey(config, syncFilePath), {
      notes: exportedNotes,
      decks: bundle.decks ?? [],
      workspace: toWorkspaceRemoteMeta(bundle.meta),
      syncedImageIds,
      revision: pushed.revision,
      baseRevision: pushed.revision,
      hasPendingChanges: false,
      updatedAt: nowIso,
    })
  }

  return {
    activeWorkspaceId: bundles[0].meta.id,
  }
}
