import type { Deck, Note, TagConfig, WorkspaceMeta } from '../types'
import { normalizeDecks } from './deck'
import {
  hydrateExportedNotes,
  type ExportedNote,
  type WorkspaceJsonExport,
} from './workspaceData'
import { ALLOWED_IMAGE_MIME_TYPES } from './image'
import { validateAndNormalizeImportedNotes } from './noteIntegrity'
import { normalizeTagConfigs } from './tagConfig'
import { normalizeWorkspaceDisplayPreferences } from './noteDate'
import { createLocalizedError } from './localizedError'
import type { LocalizedText } from './i18n'
import { buildWorkspaceFilePath, validateWorkspaceId } from './workspace'

function resolveContextPrefix(context?: string | LocalizedText): LocalizedText {
  if (!context) return { en: '', ja: '' }
  if (typeof context === 'string') {
    return { en: `${context}: `, ja: `${context}: ` }
  }
  return { en: `${context.en}: `, ja: `${context.ja}: ` }
}

/** .json.gz インポート時のデフォルト上限値（静的 SPA のメモリキャッシュ前提） */
export const MAX_IMPORT_GZ_COMPRESSED_BYTES = 100 * 1024 * 1024
export const MAX_IMPORT_GZ_UNCOMPRESSED_BYTES = 500 * 1024 * 1024

export interface ImportGzipLimits {
  maxCompressedBytes?: number
  maxUncompressedBytes?: number
}

export interface ImportedWorkspaceBundle {
  meta: WorkspaceMeta
  notes: Note[]
  tagConfigs: TagConfig[]
  decks?: Deck[]
  images: Array<{ id: string; blob: Blob }>
}

export type ImportedData = {
  kind: 'workspace'
  workspace: ImportedWorkspaceBundle
}

/**
 * Base64 Data URI（例: "data:image/webp;base64,..."）を Blob へ変換する。
 * 許可されていない MIME タイプが指定された場合はエラーを送出する。
 * 形式不正・デコード失敗時は null を返す。
 */
export function dataUriToBlob(
  dataUri: string,
  context?: string | LocalizedText,
): Blob | null {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUri.trim())
  if (!match) return null

  const mimeType = match[1].trim().toLowerCase()
  const prefix = resolveContextPrefix(context)
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    throw createLocalizedError({
      en: `${prefix.en}Disallowed image MIME type (${mimeType}); only JPEG, PNG, WebP, and GIF are allowed`,
      ja: `${prefix.ja}許可されていない画像 MIME タイプ（${mimeType}）です（JPEG / PNG / WebP / GIF のみ許可）`,
    })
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

function validateSafeImageId(
  imageId: string,
  context?: string | LocalizedText,
): string {
  const prefix = resolveContextPrefix(context)
  const trimmed = imageId.trim()
  if (
    !trimmed ||
    trimmed !== imageId ||
    trimmed.startsWith('.') ||
    trimmed.includes('..') ||
    !/^[a-zA-Z0-9._-]+$/.test(trimmed)
  ) {
    throw createLocalizedError({
      en: `${prefix.en}Invalid image ID format "${imageId}"`,
      ja: `${prefix.ja}画像 ID「${imageId}」の形式が不正です`,
    })
  }
  return trimmed
}

function normalizeImportedWorkspaceMeta(
  raw: unknown,
  index?: number,
): WorkspaceMeta {
  const indexEn = typeof index === 'number' ? ` (index ${index})` : ''
  const indexJa = typeof index === 'number' ? `（インデックス ${index}）` : ''
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw createLocalizedError({
      en: `Invalid workspace metadata format${indexEn}`,
      ja: `ワークスペースメタデータ${indexJa}の形式が不正です`,
    })
  }
  const obj = raw as Partial<WorkspaceMeta>
  if (typeof obj.id !== 'string' || !obj.id.trim()) {
    throw createLocalizedError({
      en: `Invalid workspace ID${indexEn}`,
      ja: `ワークスペース ID${indexJa}が不正です`,
    })
  }
  const id = obj.id.trim()
  const idErrorEn = validateWorkspaceId(id, [], undefined, 'en')
  if (idErrorEn) {
    const idErrorJa = validateWorkspaceId(id, [], undefined, 'ja') ?? idErrorEn
    throw createLocalizedError({
      en: `Invalid workspace ID "${id}"${indexEn}: ${idErrorEn}`,
      ja: `ワークスペース ID「${id}」${indexJa}が不正です: ${idErrorJa}`,
    })
  }

  const syncFilePath = buildWorkspaceFilePath(id)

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
    throw createLocalizedError({
      en: 'Failed to parse JSON file',
      ja: 'JSON ファイルの解析に失敗しました',
    })
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw createLocalizedError({
      en: 'Invalid workspace JSON format (expected an object)',
      ja: 'ワークスペース JSON の形式が不正です（オブジェクトではありません）',
    })
  }

  const obj = parsed as Partial<WorkspaceJsonExport>
  if (!Array.isArray(obj.notes)) {
    throw createLocalizedError({
      en: 'Workspace JSON does not contain a notes array',
      ja: 'ワークスペース JSON に notes 配列が含まれていません',
    })
  }

  const meta = normalizeImportedWorkspaceMeta(obj.workspace)
  const rawImages =
    obj.images && typeof obj.images === 'object' && !Array.isArray(obj.images)
      ? obj.images
      : {}

  const images: Array<{ id: string; blob: Blob }> = []
  const availableImageIds = new Set<string>()
  for (const [imageId, dataUri] of Object.entries(rawImages)) {
    const safeImageId = validateSafeImageId(imageId, {
      en: `Workspace "${meta.id}"`,
      ja: `ワークスペース「${meta.id}」`,
    })
    if (typeof dataUri !== 'string') {
      throw createLocalizedError({
        en: `Invalid data format for image "${safeImageId}" in workspace "${meta.id}"`,
        ja: `ワークスペース「${meta.id}」の画像「${safeImageId}」のデータ形式が不正です`,
      })
    }
    const blob = dataUriToBlob(dataUri, {
      en: `Workspace "${meta.id}", image "${safeImageId}"`,
      ja: `ワークスペース「${meta.id}」の画像「${safeImageId}」`,
    })
    if (!blob) {
      throw createLocalizedError({
        en: `Failed to decode Data URI for image "${safeImageId}" in workspace "${meta.id}"`,
        ja: `ワークスペース「${meta.id}」の画像「${safeImageId}」の Data URI デコードに失敗しました`,
      })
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
      throw createLocalizedError({
        en: `Invalid card object format (index ${idx}) in workspace "${meta.id}"`,
        ja: `ワークスペース「${meta.id}」の付箋オブジェクト（インデックス ${idx}）の形式が不正です`,
      })
    }
    const noteItem = item as ExportedNote
    if (typeof noteItem.image_id === 'string' && noteItem.image_id.length > 0) {
      validateSafeImageId(noteItem.image_id, {
        en: `Card "${noteItem.id}" in workspace "${meta.id}"`,
        ja: `ワークスペース「${meta.id}」の付箋「${noteItem.id}」`,
      })
    }
    return noteItem
  })

  const cleanedNotes = stripMissingImageIds(
    validExportedNotes,
    availableImageIds,
  )
  const validatedNotes = validateAndNormalizeImportedNotes(cleanedNotes, {
    en: `Workspace "${meta.id}"`,
    ja: `ワークスペース「${meta.id}」`,
  })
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
 * ArrayBuffer の先頭バイトが gzip マジックナンバー（0x1f 0x8b）かを判定する。
 */
export function isGzipBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 2) return false
  const view = new Uint8Array(buffer, 0, 2)
  return view[0] === 0x1f && view[1] === 0x8b
}

/**
 * gzip 圧縮された ArrayBuffer をブラウザ標準の DecompressionStream('gzip') で展開し UTF-8 文字列を返す。
 */
export async function decompressGzipToText(
  buffer: ArrayBuffer,
  limits?: ImportGzipLimits,
): Promise<string> {
  const maxCompressedBytes =
    limits?.maxCompressedBytes ?? MAX_IMPORT_GZ_COMPRESSED_BYTES
  const maxUncompressedBytes =
    limits?.maxUncompressedBytes ?? MAX_IMPORT_GZ_UNCOMPRESSED_BYTES

  if (buffer.byteLength > maxCompressedBytes) {
    throw createLocalizedError({
      en: `Gzip file size (${buffer.byteLength} bytes) exceeds limit (${maxCompressedBytes} bytes)`,
      ja: `gzip ファイルサイズ（${buffer.byteLength} バイト）が上限（${maxCompressedBytes} バイト）を超えています`,
    })
  }

  let reader: ReadableStreamDefaultReader<Uint8Array>
  try {
    const stream = new Blob([buffer])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'))
    reader = stream.getReader()
  } catch (err) {
    throw createLocalizedError(
      {
        en: 'Failed to decompress gzip file',
        ja: 'gzip ファイルの展開に失敗しました',
      },
      { cause: err },
    )
  }

  const chunks: Uint8Array[] = []
  let totalBytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > maxUncompressedBytes) {
        await reader.cancel()
        throw createLocalizedError({
          en: `Expanded gzip data exceeded uncompressed size limit (${maxUncompressedBytes} bytes)`,
          ja: `gzip ファイルの展開後サイズが上限（${maxUncompressedBytes} バイト）を超えました`,
        })
      }
      chunks.push(value)
    }
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.includes('uncompressed size limit')
    ) {
      throw err
    }
    throw createLocalizedError(
      {
        en: 'Failed to read gzip file',
        ja: 'gzip ファイルの読み込みに失敗しました',
      },
      { cause: err },
    )
  }

  const merged = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(merged)
}

/**
 * 単一ワークスペース .json.gz ファイルを展開・パース・検証する。
 */
export async function parseImportedWorkspaceJsonGz(
  buffer: ArrayBuffer,
  limits?: ImportGzipLimits,
): Promise<ImportedData> {
  const rawJson = await decompressGzipToText(buffer, limits)
  return parseImportedWorkspaceJson(rawJson)
}
