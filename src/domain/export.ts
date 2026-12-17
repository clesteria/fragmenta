import type { Deck, Note, TagConfig, WorkspaceMeta } from '../types'
import { normalizeDecks } from './deck'
import { blobToBase64 } from './image'
import { normalizeTagConfigs } from './tagConfig'
import {
  toExportedNotes,
  toWorkspaceRemoteMeta,
  type WorkspaceJsonExport,
} from './workspaceData'

/**
 * 現在のワークスペース単体を画像（Base64 Data URI）付き JSON 文字列へエクスポートする。
 * 画像取得に失敗した付箋はその画像をスキップして処理を継続する。
 */
export async function buildWorkspaceJsonExport(options: {
  workspace: WorkspaceMeta
  notes: Note[]
  tagConfigs: TagConfig[]
  decks?: Deck[]
  getImageBlob: (imageId: string) => Promise<Blob | null>
}): Promise<string> {
  const exportedNotes = toExportedNotes(options.notes)
  const imageIds = Array.from(
    new Set(
      exportedNotes
        .map((n) => n.image_id)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    ),
  )

  const images: Record<string, string> = {}
  await Promise.all(
    imageIds.map(async (imageId) => {
      try {
        const blob = await options.getImageBlob(imageId)
        if (!blob) return
        const base64 = await blobToBase64(blob)
        const mimeType = blob.type || 'image/webp'
        images[imageId] = `data:${mimeType};base64,${base64}`
      } catch {
        // 画像取得に失敗した付箋はスキップしてエクスポートを継続する
      }
    }),
  )

  const normalizedDecks = normalizeDecks(options.decks ?? [])
  const payload: WorkspaceJsonExport = {
    version: 3,
    workspace: toWorkspaceRemoteMeta(options.workspace),
    notes: exportedNotes,
    tag_configs: normalizeTagConfigs(options.tagConfigs),
    ...(normalizedDecks.length > 0 ? { decks: normalizedDecks } : {}),
    images,
  }
  return JSON.stringify(payload, null, 2)
}

/**
 * 文字列をブラウザ標準の CompressionStream('gzip') で gzip 圧縮した Blob を生成する。
 */
export async function compressTextToGzipBlob(text: string): Promise<Blob> {
  const encoded = new TextEncoder().encode(text)
  const stream = new Blob([encoded])
    .stream()
    .pipeThrough(new CompressionStream('gzip'))
  const buffer = await new Response(stream).arrayBuffer()
  return new Blob([buffer], { type: 'application/gzip' })
}

/**
 * 現在のワークスペース単体を画像（Base64 Data URI）付き .json.gz Blob へエクスポートする。
 */
export async function buildWorkspaceJsonGzExport(options: {
  workspace: WorkspaceMeta
  notes: Note[]
  tagConfigs: TagConfig[]
  decks?: Deck[]
  getImageBlob: (imageId: string) => Promise<Blob | null>
}): Promise<Blob> {
  const json = await buildWorkspaceJsonExport(options)
  return compressTextToGzipBlob(json)
}
