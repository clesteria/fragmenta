import type { Deck, Note, TagConfig, WorkspaceMeta } from '../types'
import { normalizeDecks } from './deck'
import {
  hydrateExportedNotes,
  parseWorkspaceDataJson,
  type ExportedNote,
  type WorkspaceJsonExport,
} from './export'
import { ALLOWED_IMAGE_MIME_TYPES, buildImageFilePath } from './image'
import { validateAndNormalizeImportedNotes } from './noteIntegrity'
import { normalizeTagConfigs } from './tagConfig'
import { normalizeWorkspaceDisplayPreferences } from './noteDate'
import { buildWorkspaceFilePath, validateWorkspaceId } from './workspace'

/** ZIP インポート時のデフォルト上限値（静的 SPA のメモリキャッシュ前提） */
export const MAX_IMPORT_ZIP_COMPRESSED_BYTES = 100 * 1024 * 1024
export const MAX_IMPORT_ZIP_UNCOMPRESSED_BYTES = 500 * 1024 * 1024
export const MAX_IMPORT_ZIP_ENTRIES = 10_000

export interface ImportZipLimits {
  maxCompressedBytes?: number
  maxUncompressedBytes?: number
  maxEntries?: number
}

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
 * 許可されていない MIME タイプが指定された場合はエラーを送出する。
 * 形式不正・デコード失敗時は null を返す。
 */
export function dataUriToBlob(dataUri: string, context?: string): Blob | null {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUri.trim())
  if (!match) return null

  const mimeType = match[1].trim().toLowerCase()
  const prefix = context ? `${context}: ` : ''
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    throw new Error(
      `${prefix}Disallowed image MIME type (${mimeType}); only JPEG, PNG, WebP, and GIF are allowed`,
    )
  }

  try {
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

function validateSafeRelativePath(
  rawPath: string,
  label: string,
  context?: string,
): string {
  const prefix = context ? `${context}: ` : ''
  const trimmed = rawPath.trim()
  if (!trimmed) {
    throw new Error(`${prefix}${label} is empty`)
  }
  if (
    /[\0\r\n]/.test(trimmed) ||
    trimmed.includes('\\') ||
    trimmed.startsWith('/') ||
    /^[a-zA-Z]:/.test(trimmed)
  ) {
    throw new Error(
      `${prefix}${label} "${trimmed}" contains a disallowed path notation`,
    )
  }
  const segments = trimmed.split('/')
  if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) {
    throw new Error(
      `${prefix}${label} "${trimmed}" contains an invalid path segment (such as .. or empty segment)`,
    )
  }
  return trimmed
}

function validateSafeImageId(imageId: string, context?: string): string {
  const prefix = context ? `${context}: ` : ''
  const trimmed = imageId.trim()
  if (
    !trimmed ||
    trimmed !== imageId ||
    trimmed.startsWith('.') ||
    trimmed.includes('..') ||
    !/^[a-zA-Z0-9._-]+$/.test(trimmed)
  ) {
    throw new Error(`${prefix}Invalid image ID format "${imageId}"`)
  }
  return trimmed
}

function normalizeImportedWorkspaceMeta(
  raw: unknown,
  index?: number,
): WorkspaceMeta {
  const indexLabel =
    typeof index === 'number' ? ` (index ${index})` : ''
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`Invalid workspace metadata format${indexLabel}`)
  }
  const obj = raw as Partial<WorkspaceMeta>
  if (typeof obj.id !== 'string' || !obj.id.trim()) {
    throw new Error(`Invalid workspace ID${indexLabel}`)
  }
  const id = obj.id.trim()
  const idError = validateWorkspaceId(id, [])
  if (idError) {
    throw new Error(
      `Invalid workspace ID "${id}"${indexLabel}: ${idError}`,
    )
  }

  let syncFilePath: string
  if (obj.syncFilePath === undefined) {
    syncFilePath = buildWorkspaceFilePath(id)
  } else if (typeof obj.syncFilePath !== 'string') {
    throw new Error(
      `Workspace "${id}" syncFilePath is not a string`,
    )
  } else {
    syncFilePath = validateSafeRelativePath(
      obj.syncFilePath,
      'syncFilePath',
      `Workspace "${id}"`,
    )
  }

  const name =
    typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : id
  const displayPrefs = normalizeWorkspaceDisplayPreferences(obj)
  return {
    id,
    name,
    syncFilePath,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt
        ? obj.updatedAt
        : new Date().toISOString(),
    ...(typeof obj.icon === 'string' && obj.icon ? { icon: obj.icon } : {}),
    ...displayPrefs,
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
    throw new Error('Failed to parse JSON file')
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(
      'Invalid workspace JSON format (expected an object)',
    )
  }

  const obj = parsed as Partial<WorkspaceJsonExport>
  if (!Array.isArray(obj.notes)) {
    throw new Error('Workspace JSON does not contain a notes array')
  }

  const meta = normalizeImportedWorkspaceMeta(obj.workspace)
  const rawImages =
    obj.images && typeof obj.images === 'object' && !Array.isArray(obj.images)
      ? obj.images
      : {}

  const images: Array<{ id: string; blob: Blob }> = []
  const availableImageIds = new Set<string>()
  for (const [imageId, dataUri] of Object.entries(rawImages)) {
    const safeImageId = validateSafeImageId(
      imageId,
      `Workspace "${meta.id}"`,
    )
    if (typeof dataUri !== 'string') {
      throw new Error(
        `Invalid data format for image "${safeImageId}" in workspace "${meta.id}"`,
      )
    }
    const blob = dataUriToBlob(
      dataUri,
      `Workspace "${meta.id}", image "${safeImageId}"`,
    )
    if (!blob) {
      throw new Error(
        `Failed to decode Data URI for image "${safeImageId}" in workspace "${meta.id}"`,
      )
    }
    images.push({ id: safeImageId, blob })
    availableImageIds.add(safeImageId)
  }

  const validExportedNotes = obj.notes.map((item, idx) => {
    if (
      typeof item !== 'object' ||
      item === null ||
      typeof (item as ExportedNote).id !== 'string'
    ) {
      throw new Error(
        `Invalid card object format (index ${idx}) in workspace "${meta.id}"`,
      )
    }
    const noteItem = item as ExportedNote
    if (typeof noteItem.image_id === 'string' && noteItem.image_id.length > 0) {
      validateSafeImageId(
        noteItem.image_id,
        `Card "${noteItem.id}" in workspace "${meta.id}"`,
      )
    }
    return noteItem
  })

  const cleanedNotes = stripMissingImageIds(
    validExportedNotes,
    availableImageIds,
  )
  const validatedNotes = validateAndNormalizeImportedNotes(
    cleanedNotes,
    `Workspace "${meta.id}"`,
  )
  const hydrated = hydrateExportedNotes(validatedNotes)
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
  limits?: ImportZipLimits,
): Promise<ImportedData> {
  const maxCompressedBytes =
    limits?.maxCompressedBytes ?? MAX_IMPORT_ZIP_COMPRESSED_BYTES
  const maxUncompressedBytes =
    limits?.maxUncompressedBytes ?? MAX_IMPORT_ZIP_UNCOMPRESSED_BYTES
  const maxEntries = limits?.maxEntries ?? MAX_IMPORT_ZIP_ENTRIES

  if (buffer.byteLength > maxCompressedBytes) {
    throw new Error(
      `ZIP file size (${buffer.byteLength} bytes) exceeds limit (${maxCompressedBytes} bytes)`,
    )
  }

  const { default: JSZip } = await import('jszip')
  let zip: InstanceType<typeof JSZip>
  try {
    zip = await JSZip.loadAsync(buffer)
  } catch {
    throw new Error('Failed to read ZIP file')
  }

  const entryList = Object.values(zip.files)
  if (entryList.length > maxEntries) {
    throw new Error(
      `ZIP entry count (${entryList.length}) exceeds limit (${maxEntries})`,
    )
  }

  let totalDeclaredUncompressed = 0
  for (const entry of entryList) {
    const declaredSize = (entry as { _data?: { uncompressedSize?: number } })
      ._data?.uncompressedSize
    if (typeof declaredSize === 'number' && Number.isFinite(declaredSize)) {
      totalDeclaredUncompressed += Math.max(0, declaredSize)
      if (totalDeclaredUncompressed > maxUncompressedBytes) {
        throw new Error(
          `ZIP entry "${entry.name}" exceeds total uncompressed size limit (${maxUncompressedBytes} bytes)`,
        )
      }
    }
  }

  let totalActualUncompressed = 0
  const textDecoder = new TextDecoder()
  const readEntryBytes = async (entry: {
    name: string
    async: (type: 'uint8array') => Promise<Uint8Array>
  }): Promise<Uint8Array> => {
    const bytes = await entry.async('uint8array')
    totalActualUncompressed += bytes.byteLength
    if (totalActualUncompressed > maxUncompressedBytes) {
      throw new Error(
        `Expanding ZIP entry "${entry.name}" exceeded total uncompressed size limit (${maxUncompressedBytes} bytes)`,
      )
    }
    return bytes
  }
  const readEntryText = async (entry: {
    name: string
    async: (type: 'uint8array') => Promise<Uint8Array>
  }): Promise<string> => textDecoder.decode(await readEntryBytes(entry))

  const manifestEntry = zip.file('workspaces.json')
  if (!manifestEntry) {
    throw new Error('workspaces.json not found in ZIP archive')
  }

  let manifestObj: { workspaces?: unknown }
  try {
    manifestObj = JSON.parse(await readEntryText(manifestEntry)) as {
      workspaces?: unknown
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('total uncompressed size limit')) {
      throw err
    }
    throw new Error('Failed to parse workspaces.json', { cause: err })
  }

  if (
    !Array.isArray(manifestObj.workspaces) ||
    manifestObj.workspaces.length === 0
  ) {
    throw new Error('workspaces.json contains no valid workspaces')
  }

  const bundles: ImportedWorkspaceBundle[] = []
  for (let i = 0; i < manifestObj.workspaces.length; i++) {
    const rawMeta = manifestObj.workspaces[i]
    const meta = normalizeImportedWorkspaceMeta(rawMeta, i)
    const dataEntry = zip.file(meta.syncFilePath)
    let data
    if (dataEntry) {
      try {
        data = parseWorkspaceDataJson(await readEntryText(dataEntry))
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err)
        throw new Error(
          `Failed to load workspace "${meta.id}" (${meta.syncFilePath}): ${detail}`,
          { cause: err },
        )
      }
    } else {
      data = { version: 2 as const, notes: [], tag_configs: [] }
    }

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
      const safeImageId = validateSafeImageId(
        imageId,
        `Workspace "${meta.id}"`,
      )
      const imgEntry = zip.file(buildImageFilePath(meta.id, safeImageId))
      if (!imgEntry) continue
      const bytes = await readEntryBytes(imgEntry)
      const copied = new Uint8Array(bytes.byteLength)
      copied.set(bytes)
      images.push({
        id: safeImageId,
        blob: new Blob([copied], { type: 'image/webp' }),
      })
      availableImageIds.add(safeImageId)
    }

    const cleanedNotes = stripMissingImageIds(data.notes, availableImageIds)
    const validatedNotes = validateAndNormalizeImportedNotes(
      cleanedNotes,
      `Workspace "${meta.id}"`,
    )
    const hydrated = hydrateExportedNotes(validatedNotes)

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
