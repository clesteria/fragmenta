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
      `${prefix}許可されていない画像 MIME タイプ（${mimeType}）です（JPEG / PNG / WebP / GIF のみ許可）`,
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
    throw new Error(`${prefix}${label} が空です`)
  }
  if (
    /[\0\r\n]/.test(trimmed) ||
    trimmed.includes('\\') ||
    trimmed.startsWith('/') ||
    /^[a-zA-Z]:/.test(trimmed)
  ) {
    throw new Error(
      `${prefix}${label}「${trimmed}」に許可されていないパス表記が含まれています`,
    )
  }
  const segments = trimmed.split('/')
  if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) {
    throw new Error(
      `${prefix}${label}「${trimmed}」に不正なパスセグメント（.. や空セグメント）が含まれています`,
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
    throw new Error(`${prefix}画像 ID「${imageId}」の形式が不正です`)
  }
  return trimmed
}

function normalizeImportedWorkspaceMeta(
  raw: unknown,
  index?: number,
): WorkspaceMeta {
  const indexLabel =
    typeof index === 'number' ? `（インデックス ${index}）` : ''
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`ワークスペースメタデータ${indexLabel}の形式が不正です`)
  }
  const obj = raw as Partial<WorkspaceMeta>
  if (typeof obj.id !== 'string' || !obj.id.trim()) {
    throw new Error(`ワークスペース ID${indexLabel}が不正です`)
  }
  const id = obj.id.trim()
  const idError = validateWorkspaceId(id, [])
  if (idError) {
    throw new Error(
      `ワークスペース ID「${id}」${indexLabel}が不正です: ${idError}`,
    )
  }

  let syncFilePath: string
  if (obj.syncFilePath === undefined) {
    syncFilePath = buildWorkspaceFilePath(id)
  } else if (typeof obj.syncFilePath !== 'string') {
    throw new Error(
      `ワークスペース「${id}」の syncFilePath が文字列ではありません`,
    )
  } else {
    syncFilePath = validateSafeRelativePath(
      obj.syncFilePath,
      'syncFilePath',
      `ワークスペース「${id}」`,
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
    const safeImageId = validateSafeImageId(
      imageId,
      `ワークスペース「${meta.id}」`,
    )
    if (typeof dataUri !== 'string') {
      throw new Error(
        `ワークスペース「${meta.id}」の画像「${safeImageId}」のデータ形式が不正です`,
      )
    }
    const blob = dataUriToBlob(
      dataUri,
      `ワークスペース「${meta.id}」の画像「${safeImageId}」`,
    )
    if (!blob) {
      throw new Error(
        `ワークスペース「${meta.id}」の画像「${safeImageId}」の Data URI デコードに失敗しました`,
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
        `ワークスペース「${meta.id}」の付箋オブジェクト（インデックス ${idx}）の形式が不正です`,
      )
    }
    const noteItem = item as ExportedNote
    if (typeof noteItem.image_id === 'string' && noteItem.image_id.length > 0) {
      validateSafeImageId(
        noteItem.image_id,
        `ワークスペース「${meta.id}」の付箋「${noteItem.id}」`,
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
    `ワークスペース「${meta.id}」`,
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
      `ZIP ファイルサイズ（${buffer.byteLength} bytes）が上限（${maxCompressedBytes} bytes）を超過しています`,
    )
  }

  const { default: JSZip } = await import('jszip')
  let zip: InstanceType<typeof JSZip>
  try {
    zip = await JSZip.loadAsync(buffer)
  } catch {
    throw new Error('ZIP ファイルの読み込みに失敗しました')
  }

  const entryList = Object.values(zip.files)
  if (entryList.length > maxEntries) {
    throw new Error(
      `ZIP 内のエントリ数（${entryList.length} 件）が上限（${maxEntries} 件）を超過しています`,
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
          `ZIP 内のエントリ「${entry.name}」で展開後総サイズ上限（${maxUncompressedBytes} bytes）を超過しています`,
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
        `ZIP エントリ「${entry.name}」の展開で総サイズ上限（${maxUncompressedBytes} bytes）を超過しました`,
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
    throw new Error('ZIP 内に workspaces.json が見つかりません')
  }

  let manifestObj: { workspaces?: unknown }
  try {
    manifestObj = JSON.parse(await readEntryText(manifestEntry)) as {
      workspaces?: unknown
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('総サイズ上限')) {
      throw err
    }
    throw new Error('workspaces.json の解析に失敗しました', { cause: err })
  }

  if (
    !Array.isArray(manifestObj.workspaces) ||
    manifestObj.workspaces.length === 0
  ) {
    throw new Error('workspaces.json に有効なワークスペースが含まれていません')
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
          `ワークスペース「${meta.id}」（${meta.syncFilePath}）の読み込みに失敗しました: ${detail}`,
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
        `ワークスペース「${meta.id}」`,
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
      `ワークスペース「${meta.id}」`,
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
