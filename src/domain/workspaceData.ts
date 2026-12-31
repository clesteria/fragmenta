import type {
  AccentColor,
  Deck,
  Note,
  NoteColor,
  Tag,
  WorkspaceDataFile,
  WorkspaceMeta,
  WorkspaceRemoteMeta,
} from '../types'
import { normalizeDecks } from './deck'
import { validateSafeImageId } from './image'
import { createLocalizedError } from './localizedError'
import { normalizeNoteColor, normalizeNoteTagNames } from './noteIntegrity'

/** JSON エクスポート／ワークスペース保存時の非正規化付箋オブジェクト */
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
        ja: 'Card オブジェクトの形式が不正です',
      })
    }
    const noteItem = item as ExportedNote
    if (typeof noteItem.image_id === 'string' && noteItem.image_id.length > 0) {
      validateSafeImageId(noteItem.image_id, {
        en: `Card "${noteItem.id}"`,
        ja: `Card「${noteItem.id}」`,
      })
    }
    return noteItem
  })
}

export const DEFAULT_ACCENT_COLOR: AccentColor = 'red'

const VALID_ACCENT_COLORS = new Set<string>([
  'red',
  'amber',
  'green',
  'blue',
  'purple',
  'gray',
])

export function isValidAccentColor(value: unknown): value is AccentColor {
  return typeof value === 'string' && VALID_ACCENT_COLORS.has(value)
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
    ...(isValidAccentColor(obj.accent) ? { accent: obj.accent } : {}),
    ...(typeof obj.showNoteDate === 'boolean'
      ? { showNoteDate: obj.showNoteDate }
      : {}),
    ...(typeof obj.noteDateFormat === 'string' && obj.noteDateFormat
      ? { noteDateFormat: obj.noteDateFormat }
      : {}),
    ...(typeof obj.focusNoteDateFormat === 'string' && obj.focusNoteDateFormat
      ? { focusNoteDateFormat: obj.focusNoteDateFormat }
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
    ...(isValidAccentColor(meta.accent) ? { accent: meta.accent } : {}),
    ...(meta.showNoteDate !== undefined
      ? { showNoteDate: meta.showNoteDate }
      : {}),
    ...(meta.noteDateFormat ? { noteDateFormat: meta.noteDateFormat } : {}),
    ...(meta.focusNoteDateFormat
      ? { focusNoteDateFormat: meta.focusNoteDateFormat }
      : {}),
    ...(meta.readOnlySortBy ? { readOnlySortBy: meta.readOnlySortBy } : {}),
  }
}

/**
 * ワークスペース実体ファイル（{ version: 3, workspace?, notes, decks? }）をパースする。
 */
export function parseWorkspaceDataJson(rawJson: string): WorkspaceDataFile {
  const parsed: unknown = JSON.parse(rawJson)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw createLocalizedError({
      en: 'Invalid workspace data format',
      ja: 'Workspace データの形式が不正です',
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
            ja: 'Card オブジェクトの形式が不正です',
          })
        }
        const noteItem = item as ExportedNote
        if (
          typeof noteItem.image_id === 'string' &&
          noteItem.image_id.length > 0
        ) {
          validateSafeImageId(noteItem.image_id, {
            en: `Card "${noteItem.id}"`,
            ja: `Card「${noteItem.id}」`,
          })
        }
        return noteItem
      })
    : []

  const workspace = normalizeWorkspaceRemoteMeta(obj.workspace)

  return {
    version: 3,
    ...(workspace ? { workspace } : {}),
    notes,
    decks: normalizeDecks(obj.decks),
  }
}

/**
 * ワークスペース実体ファイルを JSON 文字列へシリアライズする。
 */
export function serializeWorkspaceData(
  notes: ExportedNote[],
  decks: Deck[] = [],
  workspace?: WorkspaceRemoteMeta,
): string {
  const normalizedDecks = normalizeDecks(decks)
  const payload: WorkspaceDataFile = {
    version: 3,
    ...(workspace ? { workspace } : {}),
    notes,
    ...(normalizedDecks.length > 0 ? { decks: normalizedDecks } : {}),
  }
  return JSON.stringify(payload, null, 2)
}
