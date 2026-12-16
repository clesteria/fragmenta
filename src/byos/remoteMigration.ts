import {
  buildImageFilePath,
  createLocalizedError,
  resolveRuntimeLocale,
  serializeWorkspaceData,
  toWorkspaceRemoteMeta,
  type ExportedNote,
  type ImportedWorkspaceBundle,
} from '../domain'
import { LocalNoteRepository, getSampleWorkspaces } from '../repositories'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { Note, WorkspaceMeta } from '../types'
import {
  getByosSnapshotKey,
  getWorkspaceSyncFilePath,
  type ByosConfig,
} from './config'
import type { BatchCommitAction, RemoteStorageProvider } from './remoteStorage'

const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function toExportedNotesList(notes: Note[]): ExportedNote[] {
  return notes.map((n) => ({
    id: n.id,
    user_id: n.user_id,
    next_note_ids: n.next_note_ids,
    content: n.content,
    color: n.color,
    is_pinned: n.is_pinned,
    ...(n.sort_order !== undefined ? { sort_order: n.sort_order } : {}),
    ...(n.pinned_sort_order !== undefined
      ? { pinned_sort_order: n.pinned_sort_order }
      : {}),
    ...(n.image_id ? { image_id: n.image_id } : {}),
    created_at: n.created_at,
    updated_at: n.updated_at,
    tags: n.tags.map((t) => t.name),
  }))
}

function readLocalWorkspaceMetaList(): WorkspaceMeta[] {
  try {
    const raw = localStorage.getItem(LOCAL_WORKSPACES_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as WorkspaceMeta[]
      }
    }
  } catch {
    // ignore
  }
  return getSampleWorkspaces(resolveRuntimeLocale())
}

/**
 * ローカル保存領域（localStorage + ImageStore）に保持されている全ワークスペースデータをバンドル配列として収集する。
 */
export async function collectLocalWorkspaceBundles(
  imageStore: ImageStore,
): Promise<ImportedWorkspaceBundle[]> {
  const metas = readLocalWorkspaceMetaList()
  const bundles: ImportedWorkspaceBundle[] = []

  for (const meta of metas) {
    const repo = new LocalNoteRepository(meta.id, imageStore)
    const [notes, tagConfigs, decks] = await Promise.all([
      repo.getAllNotes(),
      repo.getTagConfigs(),
      repo.getDecks(),
    ])
    const imageIds = new Set<string>()
    for (const note of notes) {
      if (note.image_id) {
        imageIds.add(note.image_id)
      }
    }
    const images: Array<{ id: string; blob: Blob }> = []
    for (const imageId of imageIds) {
      const blob = await repo.getImageBlob(imageId)
      if (blob) {
        images.push({ id: imageId, blob })
      }
    }
    bundles.push({
      meta,
      notes,
      tagConfigs,
      decks,
      images,
    })
  }

  return bundles
}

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
      ja: '移行対象のワークスペースがありません',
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

    const exportedNotes = toExportedNotesList(bundle.notes)

    actions.push({
      action: remoteDataExists ? 'update' : 'create',
      filePath: syncFilePath,
      content: serializeWorkspaceData(
        exportedNotes,
        bundle.tagConfigs,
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
    const exportedNotes = toExportedNotesList(bundle.notes)
    const syncedImageIds = bundle.images.map((img) => img.id)
    await snapshotStore.save(getByosSnapshotKey(config, syncFilePath), {
      notes: exportedNotes,
      tagConfigs: bundle.tagConfigs,
      decks: bundle.decks ?? [],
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
