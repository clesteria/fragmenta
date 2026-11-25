import type { Deck, Note, TagConfig, WorkspaceMeta } from '../types'
import { normalizeDecks } from './deck'
import {
  hydrateExportedNotes,
  parseWorkspaceDataJson,
  type ExportedNote,
  type WorkspaceJsonExport,
} from './export'
import { buildImageFilePath } from './image'
import { normalizeTagConfigs } from './tagConfig'
import { buildWorkspaceFilePath } from './workspace'

export interface ImportedWorkspaceBundle {
  meta: WorkspaceMeta
  notes: Note[]
  tagConfigs: TagConfig[]
  decks?: Deck[]
  images: Array<{ id: string; blob: Blob }>
}

export type ImportedData =
  | {
      kind: 'workspace'
      workspace: ImportedWorkspaceBundle
    }
  | {
      kind: 'repository'
      workspaces: ImportedWorkspaceBundle[]
    }

/**
 * Base64 Data URI（例: "data:image/webp;base64,..."）を Blob へ変換する。
 * 形式不正時は null を返す。
 */
export function dataUriToBlob(dataUri: string): Blob | null {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUri.trim())
  if (!match) return null

  try {
    const mimeType = match[1]
    const binary = atob(match[2])
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return new Blob([bytes], { type: mimeType })
  } catch {
    return null
  }
}

function normalizeImportedWorkspaceMeta(raw: unknown): WorkspaceMeta {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('ワークスペースメタデータの形式が不正です')
  }
  const obj = raw as Partial<WorkspaceMeta>
  if (typeof obj.id !== 'string' || !obj.id.trim()) {
    throw new Error('ワークスペース ID が不正です')
  }
  const id = obj.id.trim()
  const name =
    typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : id
  return {
    id,
    name,
    syncFilePath:
      typeof obj.syncFilePath === 'string' && obj.syncFilePath.trim()
        ? obj.syncFilePath.trim()
        : buildWorkspaceFilePath(id),
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt
        ? obj.updatedAt
        : new Date().toISOString(),
    ...(typeof obj.icon === 'string' && obj.icon ? { icon: obj.icon } : {}),
  }
}

function stripMissingImageIds(
  exportedNotes: ExportedNote[],
  availableImageIds: Set<string>,
): ExportedNote[] {
  return exportedNotes.map((note) => {
    if (note.image_id && !availableImageIds.has(note.image_id)) {
      const rest = { ...note }
      delete rest.image_id
      return rest
    }
    return note
  })
}

/**
 * 単一ワークスペース JSON エクスポート文字列をパース・検証する。
 */
export function parseImportedWorkspaceJson(rawJson: string): ImportedData {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch {
    throw new Error('JSON ファイルの解析に失敗しました')
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(
      'ワークスペース JSON の形式が不正です（オブジェクトではありません）',
    )
  }

  const obj = parsed as Partial<WorkspaceJsonExport>
  if (!Array.isArray(obj.notes)) {
    throw new Error('ワークスペース JSON に notes 配列が含まれていません')
  }

  const meta = normalizeImportedWorkspaceMeta(obj.workspace)
  const rawImages =
    obj.images && typeof obj.images === 'object' && !Array.isArray(obj.images)
      ? obj.images
      : {}

  const images: Array<{ id: string; blob: Blob }> = []
  const availableImageIds = new Set<string>()
  for (const [imageId, dataUri] of Object.entries(rawImages)) {
    if (typeof dataUri !== 'string') continue
    const blob = dataUriToBlob(dataUri)
    if (!blob) continue
    images.push({ id: imageId, blob })
    availableImageIds.add(imageId)
  }

  const validExportedNotes = obj.notes.map((item) => {
    if (
      typeof item !== 'object' ||
      item === null ||
      typeof (item as ExportedNote).id !== 'string'
    ) {
      throw new Error('付箋オブジェクトの形式が不正です')
    }
    return item as ExportedNote
  })

  const cleanedNotes = stripMissingImageIds(
    validExportedNotes,
    availableImageIds,
  )
  const hydrated = hydrateExportedNotes(cleanedNotes)
  const tagConfigs = Array.isArray(obj.tag_configs)
    ? normalizeTagConfigs(obj.tag_configs)
    : []
  const decks = normalizeDecks((obj as Partial<WorkspaceJsonExport>).decks)

  return {
    kind: 'workspace',
    workspace: {
      meta,
      notes: hydrated.notes,
      tagConfigs,
      decks,
      images,
    },
  }
}

/**
 * リポジトリ構成 ZIP アーカイブをパース・検証する。
 */
export async function parseImportedRepositoryZip(
  buffer: ArrayBuffer,
): Promise<ImportedData> {
  const { default: JSZip } = await import('jszip')
  let zip: InstanceType<typeof JSZip>
  try {
    zip = await JSZip.loadAsync(buffer)
  } catch {
    throw new Error('ZIP ファイルの読み込みに失敗しました')
  }

  const manifestEntry = zip.file('workspaces.json')
  if (!manifestEntry) {
    throw new Error('ZIP 内に workspaces.json が見つかりません')
  }

  let manifestObj: { workspaces?: unknown }
  try {
    manifestObj = JSON.parse(await manifestEntry.async('string')) as {
      workspaces?: unknown
    }
  } catch {
    throw new Error('workspaces.json の解析に失敗しました')
  }

  if (
    !Array.isArray(manifestObj.workspaces) ||
    manifestObj.workspaces.length === 0
  ) {
    throw new Error('workspaces.json に有効なワークスペースが含まれていません')
  }

  const bundles: ImportedWorkspaceBundle[] = []
  for (const rawMeta of manifestObj.workspaces) {
    const meta = normalizeImportedWorkspaceMeta(rawMeta)
    const dataEntry = zip.file(meta.syncFilePath)
    const data = dataEntry
      ? parseWorkspaceDataJson(await dataEntry.async('string'))
      : { version: 2 as const, notes: [], tag_configs: [] }

    const imageIds = Array.from(
      new Set(
        data.notes
          .map((n) => n.image_id)
          .filter(
            (id): id is string => typeof id === 'string' && id.length > 0,
          ),
      ),
    )

    const images: Array<{ id: string; blob: Blob }> = []
    const availableImageIds = new Set<string>()
    for (const imageId of imageIds) {
      const imgEntry = zip.file(buildImageFilePath(meta.id, imageId))
      if (!imgEntry) continue
      const bytes = await imgEntry.async('uint8array')
      const copied = new Uint8Array(bytes.byteLength)
      copied.set(bytes)
      images.push({
        id: imageId,
        blob: new Blob([copied], { type: 'image/webp' }),
      })
      availableImageIds.add(imageId)
    }

    const cleanedNotes = stripMissingImageIds(data.notes, availableImageIds)
    const hydrated = hydrateExportedNotes(cleanedNotes)

    bundles.push({
      meta,
      notes: hydrated.notes,
      tagConfigs: data.tag_configs,
      decks: data.decks ?? [],
      images,
    })
  }

  return {
    kind: 'repository',
    workspaces: bundles,
  }
}
