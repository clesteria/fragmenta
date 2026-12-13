import {
  buildWorkspaceFilePath,
  createLocalizedError,
  resolveRuntimeLocale,
  serializeWorkspaceData,
  type ExportedNote,
  type ImportedWorkspaceBundle,
} from '../domain'
import { LocalNoteRepository, getSampleWorkspaces } from '../repositories'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { Note, WorkspacesManifest, WorkspaceMeta } from '../types'
import { getByosSnapshotKey, type ByosConfig } from './config'
import type { BatchCommitAction, RemoteStorageProvider } from './remoteStorage'

const MANIFEST_FILE_PATH = 'workspaces.json'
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

function buildImageFilePath(workspaceId: string, imageId: string): string {
  return `images/${workspaceId}/${imageId}.webp`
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
 * リモートストレージに workspaces.json が存在するか確認する。
 */
export async function checkRemoteManifestExists(
  provider: RemoteStorageProvider,
  token: string | null,
): Promise<{ exists: boolean; revision: string | null }> {
  const res = await provider.pullRawFile({
    filePath: MANIFEST_FILE_PATH,
    token,
  })
  if (!res.exists) {
    return { exists: false, revision: null }
  }
  try {
    const parsed = JSON.parse(res.content) as Partial<WorkspacesManifest>
    const hasWorkspaces =
      Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0
    return {
      exists: hasWorkspaces,
      revision: res.revision,
    }
  } catch {
    return { exists: true, revision: res.revision }
  }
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
  const { provider, token, config, snapshotStore, imageStore, bundles, mode } =
    options

  if (bundles.length === 0) {
    throw createLocalizedError({
      en: 'No workspaces available to migrate',
      ja: '移行対象のワークスペースがありません',
    })
  }

  const manifestRaw = await provider.pullRawFile({
    filePath: MANIFEST_FILE_PATH,
    token,
  })

  let existingWorkspaces: WorkspaceMeta[] = []
  if (manifestRaw.exists && manifestRaw.content.trim()) {
    try {
      const parsed = JSON.parse(
        manifestRaw.content,
      ) as Partial<WorkspacesManifest>
      if (Array.isArray(parsed.workspaces)) {
        existingWorkspaces = parsed.workspaces
      }
    } catch {
      existingWorkspaces = []
    }
  }

  let nextWorkspaces: WorkspaceMeta[]
  if (mode === 'replace_all') {
    nextWorkspaces = bundles.map((b) => ({
      ...b.meta,
      syncFilePath: b.meta.syncFilePath || buildWorkspaceFilePath(b.meta.id),
    }))
  } else {
    const targetMeta = {
      ...bundles[0].meta,
      syncFilePath:
        bundles[0].meta.syncFilePath ||
        buildWorkspaceFilePath(bundles[0].meta.id),
    }
    const existsInManifest = existingWorkspaces.some(
      (w) => w.id === targetMeta.id,
    )
    nextWorkspaces = existsInManifest
      ? existingWorkspaces.map((w) => (w.id === targetMeta.id ? targetMeta : w))
      : [...existingWorkspaces, targetMeta]
  }

  const actions: BatchCommitAction[] = []
  const existingMap = new Map(existingWorkspaces.map((w) => [w.id, w]))

  for (const bundle of bundles) {
    const syncFilePath =
      bundle.meta.syncFilePath || buildWorkspaceFilePath(bundle.meta.id)

    let remoteDataExists = false
    let remoteDataRevision: string | null = null
    const remoteImageIdSet = new Set<string>()

    if (existingMap.has(bundle.meta.id) || mode === 'upsert_single') {
      const existingRaw = await provider.pullRawFile({
        filePath: syncFilePath,
        token,
      })
      remoteDataExists = existingRaw.exists
      remoteDataRevision = existingRaw.revision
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
      ),
      lastCommitId: remoteDataRevision,
    })
  }

  // replace_all 時は不要になった旧ワークスペースデータと画像を削除する
  if (mode === 'replace_all') {
    const nextIdSet = new Set(nextWorkspaces.map((w) => w.id))
    for (const oldWs of existingWorkspaces) {
      if (nextIdSet.has(oldWs.id)) continue
      const oldPath = oldWs.syncFilePath || buildWorkspaceFilePath(oldWs.id)
      try {
        const oldPulled = await provider.pull({ filePath: oldPath, token })
        for (const n of oldPulled.notes) {
          if (n.image_id) {
            actions.push({
              action: 'delete',
              filePath: buildImageFilePath(oldWs.id, n.image_id),
            })
          }
        }
      } catch {
        // ignore
      }
      actions.push({
        action: 'delete',
        filePath: oldPath,
      })
      await snapshotStore.clear(getByosSnapshotKey(config, oldPath))
    }
  }

  actions.push({
    action: manifestRaw.exists ? 'update' : 'create',
    filePath: MANIFEST_FILE_PATH,
    content: JSON.stringify({ workspaces: nextWorkspaces }, null, 2),
    lastCommitId: manifestRaw.revision,
  })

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
    const syncFilePath =
      bundle.meta.syncFilePath || buildWorkspaceFilePath(bundle.meta.id)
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
    activeWorkspaceId: nextWorkspaces[0].id,
  }
}
