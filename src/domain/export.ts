import type {
  Deck,
  Note,
  NoteColor,
  Tag,
  TagConfig,
  WorkspaceDataFile,
  WorkspaceMeta,
  WorkspaceRemoteMeta,
} from '../types'
import { normalizeDecks } from './deck'
import { createLocalizedError } from './localizedError'
import { blobToBase64, buildImageFilePath } from './image'
import { normalizeNoteColor, normalizeNoteTagNames } from './noteIntegrity'
import { normalizeTagConfigs } from './tagConfig'

/** JSON エクスポート時の非正規化付箋オブジェクト */
export interface ExportedNote {
  id: string
  user_id: string
  content: string
  color: NoteColor | null
  is_pinned: boolean
  sort_order?: number
  pinned_sort_order?: number
  image_id?: string | null
  next_note_ids: string[]
  tags: string[]
  created_at: string
  updated_at: string
}

/** 単一ワークスペース JSON エクスポート形式 */
export interface WorkspaceJsonExport {
  version: 3
  workspace: WorkspaceRemoteMeta
  notes: ExportedNote[]
  tag_configs: TagConfig[]
  decks?: Deck[]
  /** image_id -> Data URI ("data:image/webp;base64,...") */
  images: Record<string, string>
}

/**
 * 付箋配列を非正規化JSONオブジェクト配列へ変換する。
 */
export function toExportedNotes(notes: Note[]): ExportedNote[] {
  return notes.map((note) => ({
    id: note.id,
    user_id: note.user_id,
    content: note.content,
    color: note.color,
    is_pinned: note.is_pinned,
    ...(typeof note.sort_order === 'number'
      ? { sort_order: note.sort_order }
      : {}),
    ...(typeof note.pinned_sort_order === 'number'
      ? { pinned_sort_order: note.pinned_sort_order }
      : {}),
    ...(note.image_id ? { image_id: note.image_id } : {}),
    next_note_ids: [...note.next_note_ids],
    tags: note.tags.map((t) => t.name),
    created_at: note.created_at,
    updated_at: note.updated_at,
  }))
}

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
 * 非正規化JSONオブジェクト配列からドメインの Note[] と Tag[] を復元する。
 * タグIDはタグ名（小文字正規化キー）に対して決定的に割り当てる。
 */
export function hydrateExportedNotes(exported: ExportedNote[]): {
  notes: Note[]
  tags: Tag[]
} {
  const tagMap = new Map<string, Tag>()

  const notes: Note[] = exported.map((item) => {
    const noteTags: Tag[] = []
    const seenNames = new Set<string>()
    const userId = item.user_id || 'byos-user'

    const normalizedTagNames = normalizeNoteTagNames(item.tags)
    for (const name of normalizedTagNames) {
      const key = name.toLowerCase()
      if (seenNames.has(key)) continue
      seenNames.add(key)

      let tag = tagMap.get(key)
      if (!tag) {
        tag = {
          id: `tag:${key}`,
          user_id: userId,
          name,
        }
        tagMap.set(key, tag)
      }
      noteTags.push(tag)
    }

    const { color } = normalizeNoteColor(item.color)

    return {
      id: item.id,
      user_id: userId,
      next_note_ids: Array.isArray(item.next_note_ids)
        ? [...item.next_note_ids]
        : [],
      content: typeof item.content === 'string' ? item.content : '',
      color,
      is_pinned: Boolean(item.is_pinned),
      ...(typeof item.sort_order === 'number'
        ? { sort_order: item.sort_order }
        : {}),
      ...(typeof item.pinned_sort_order === 'number'
        ? { pinned_sort_order: item.pinned_sort_order }
        : {}),
      ...(typeof item.image_id === 'string' && item.image_id
        ? { image_id: item.image_id }
        : {}),
      created_at: item.created_at,
      updated_at: item.updated_at,
      tags: noteTags,
    }
  })

  return {
    notes,
    tags: Array.from(tagMap.values()),
  }
}

/**
 * 非正規化JSON文字列をパースして ExportedNote[] を返す。
 */
export function parseExportedNotesJson(rawJson: string): ExportedNote[] {
  const parsed: unknown = JSON.parse(rawJson)
  if (!Array.isArray(parsed)) {
    throw createLocalizedError({
      en: 'Invalid JSON data format (expected an array)',
      ja: 'JSONデータの形式が不正です（配列ではありません）',
    })
  }
  return parsed.map((item) => {
    if (
      typeof item !== 'object' ||
      item === null ||
      typeof (item as ExportedNote).id !== 'string'
    ) {
      throw createLocalizedError({
        en: 'Invalid card object format',
        ja: '付箋オブジェクトの形式が不正です',
      })
    }
    return item as ExportedNote
  })
}

function normalizeWorkspaceRemoteMeta(
  raw: unknown,
): WorkspaceRemoteMeta | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const obj = raw as Partial<WorkspaceRemoteMeta>
  if (typeof obj.id !== 'string' || !obj.id.trim()) return undefined
  if (typeof obj.name !== 'string' || !obj.name.trim()) return undefined
  return {
    id: obj.id.trim(),
    name: obj.name.trim(),
    ...(typeof obj.icon === 'string' && obj.icon ? { icon: obj.icon } : {}),
    ...(typeof obj.showNoteDate === 'boolean'
      ? { showNoteDate: obj.showNoteDate }
      : {}),
    ...(typeof obj.noteDateFormat === 'string' && obj.noteDateFormat
      ? { noteDateFormat: obj.noteDateFormat }
      : {}),
    ...(typeof obj.readOnlySortBy === 'string' && obj.readOnlySortBy
      ? { readOnlySortBy: obj.readOnlySortBy }
      : {}),
  }
}

/**
 * WorkspaceMeta からリモート保存・エクスポート用のメタ情報（接続設定・updatedAt・syncFilePath を除外）を抽出する。
 */
export function toWorkspaceRemoteMeta(
  meta: WorkspaceMeta,
): WorkspaceRemoteMeta {
  return {
    id: meta.id,
    name: meta.name,
    ...(meta.icon ? { icon: meta.icon } : {}),
    ...(meta.showNoteDate !== undefined
      ? { showNoteDate: meta.showNoteDate }
      : {}),
    ...(meta.noteDateFormat ? { noteDateFormat: meta.noteDateFormat } : {}),
    ...(meta.readOnlySortBy ? { readOnlySortBy: meta.readOnlySortBy } : {}),
  }
}

/**
 * ワークスペース実体ファイル（{ version: 3, workspace?, notes, tag_configs }）をパースする。
 */
export function parseWorkspaceDataJson(rawJson: string): WorkspaceDataFile {
  const parsed: unknown = JSON.parse(rawJson)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw createLocalizedError({
      en: 'Invalid workspace data format',
      ja: 'ワークスペースデータの形式が不正です',
    })
  }
  const obj = parsed as Partial<WorkspaceDataFile>
  const notes = Array.isArray(obj.notes)
    ? obj.notes.map((item) => {
        if (
          typeof item !== 'object' ||
          item === null ||
          typeof (item as ExportedNote).id !== 'string'
        ) {
          throw createLocalizedError({
            en: 'Invalid card object format',
            ja: '付箋オブジェクトの形式が不正です',
          })
        }
        return item as ExportedNote
      })
    : []

  const workspace = normalizeWorkspaceRemoteMeta(obj.workspace)

  return {
    version: 3,
    ...(workspace ? { workspace } : {}),
    notes,
    tag_configs: Array.isArray(obj.tag_configs)
      ? normalizeTagConfigs(obj.tag_configs)
      : [],
    decks: normalizeDecks(obj.decks),
  }
}

/**
 * ワークスペース実体ファイルを JSON 文字列へシリアライズする。
 */
export function serializeWorkspaceData(
  notes: ExportedNote[],
  tagConfigs: TagConfig[] = [],
  decks: Deck[] = [],
  workspace?: WorkspaceRemoteMeta,
): string {
  const normalizedDecks = normalizeDecks(decks)
  const payload: WorkspaceDataFile = {
    version: 3,
    ...(workspace ? { workspace } : {}),
    notes,
    tag_configs: normalizeTagConfigs(tagConfigs),
    ...(normalizedDecks.length > 0 ? { decks: normalizedDecks } : {}),
  }
  return JSON.stringify(payload, null, 2)
}

/**
 * GitLab リポジトリ連携時の構成（workspaces.json / data/<id>.json / images/<ws_id>/<image_id>.webp）を
 * そのまま ZIP アーカイブとして生成する。
 */
export async function createRepositoryZipBlob(options: {
  workspaces: WorkspaceMeta[]
  loadWorkspaceData: (ws: WorkspaceMeta) => Promise<{
    notes: ExportedNote[]
    tagConfigs: TagConfig[]
    decks?: Deck[]
  }>
  loadImageBlob: (workspaceId: string, imageId: string) => Promise<Blob | null>
}): Promise<Blob> {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  zip.file(
    'workspaces.json',
    JSON.stringify(
      {
        workspaces: options.workspaces.map((ws) => ({
          ...toWorkspaceRemoteMeta(ws),
          syncFilePath: ws.syncFilePath,
        })),
      },
      null,
      2,
    ),
  )

  for (const ws of options.workspaces) {
    const data = await options.loadWorkspaceData(ws)
    zip.file(
      ws.syncFilePath,
      serializeWorkspaceData(data.notes, data.tagConfigs, data.decks ?? []),
    )

    const imageIds = Array.from(
      new Set(
        data.notes
          .map((n) => n.image_id)
          .filter(
            (id): id is string => typeof id === 'string' && id.length > 0,
          ),
      ),
    )

    for (const imageId of imageIds) {
      try {
        const blob = await options.loadImageBlob(ws.id, imageId)
        if (!blob) continue
        zip.file(buildImageFilePath(ws.id, imageId), await blob.arrayBuffer())
      } catch {
        // 画像取得に失敗した付箋はスキップしてエクスポートを継続する
      }
    }
  }

  return zip.generateAsync({ type: 'blob' })
}
