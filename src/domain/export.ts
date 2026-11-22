import JSZip from 'jszip'
import type { Note, NoteColor, Tag, TagConfig, WorkspaceDataFile } from '../types'
import { getNoteSummary } from './content'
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

/**
 * ファイル名として使用できない文字をサニタイズする。
 */
export function sanitizeFilename(raw: string): string {
  return raw
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .trim()
    .replace(/\.+$/, '')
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
 * 付箋配列を非正規化JSON文字列へ変換する。
 */
export function buildJsonExport(notes: Note[]): string {
  return JSON.stringify(toExportedNotes(notes), null, 2)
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

    for (const rawName of item.tags ?? []) {
      const name = rawName.trim()
      if (!name) continue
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

    return {
      id: item.id,
      user_id: userId,
      next_note_ids: Array.isArray(item.next_note_ids)
        ? [...item.next_note_ids]
        : [],
      content: item.content ?? '',
      color: item.color ?? null,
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
    throw new Error('JSONデータの形式が不正です（配列ではありません）')
  }
  return parsed.map((item) => {
    if (
      typeof item !== 'object' ||
      item === null ||
      typeof (item as ExportedNote).id !== 'string'
    ) {
      throw new Error('付箋オブジェクトの形式が不正です')
    }
    return item as ExportedNote
  })
}

/**
 * ワークスペース実体ファイル（{ version: 2, notes, tag_configs }）をパースする。
 */
export function parseWorkspaceDataJson(rawJson: string): WorkspaceDataFile {
  const parsed: unknown = JSON.parse(rawJson)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('ワークスペースデータの形式が不正です')
  }
  const obj = parsed as Partial<WorkspaceDataFile>
  const notes = Array.isArray(obj.notes)
    ? obj.notes.map((item) => {
        if (
          typeof item !== 'object' ||
          item === null ||
          typeof (item as ExportedNote).id !== 'string'
        ) {
          throw new Error('付箋オブジェクトの形式が不正です')
        }
        return item as ExportedNote
      })
    : []

  return {
    version: 2,
    notes,
    tag_configs: Array.isArray(obj.tag_configs)
      ? normalizeTagConfigs(obj.tag_configs)
      : [],
  }
}

/**
 * ワークスペース実体ファイルを JSON 文字列へシリアライズする。
 */
export function serializeWorkspaceData(
  notes: ExportedNote[],
  tagConfigs: TagConfig[] = [],
): string {
  const payload: WorkspaceDataFile = {
    version: 2,
    notes,
    tag_configs: normalizeTagConfigs(tagConfigs),
  }
  return JSON.stringify(payload, null, 2)
}

/**
 * 1つの付箋を YAML Frontmatter 付き Markdown テキストへ変換する。
 */
export function formatNoteMarkdown(note: Note): string {
  const tagList = note.tags.map((t) => JSON.stringify(t.name)).join(', ')
  const nextNoteList = note.next_note_ids
    .map((id) => JSON.stringify(id))
    .join(', ')

  const lines = [
    '---',
    `id: ${JSON.stringify(note.id)}`,
    `tags: [${tagList}]`,
    `next_note_ids: [${nextNoteList}]`,
    `created_at: ${JSON.stringify(note.created_at)}`,
    `updated_at: ${JSON.stringify(note.updated_at)}`,
    '---',
    note.content,
  ]

  return lines.join('\n')
}

/**
 * ZIP 内に格納するファイル名と Markdown 本文のペア配列を生成する。
 * 同名ファイルが重複する場合は ID 先頭8文字を付与して衝突を回避する。
 */
export function buildMarkdownZipFiles(
  notes: Note[],
): Array<{ filename: string; content: string }> {
  const usedNames = new Set<string>()

  return notes.map((note) => {
    const summary = getNoteSummary(note.content, 24).replace(/…$/, '')
    const baseName = sanitizeFilename(summary) || note.id
    let candidate = `${baseName}.md`
    if (usedNames.has(candidate.toLowerCase())) {
      candidate = `${baseName}_${note.id.slice(0, 8)}.md`
    }
    usedNames.add(candidate.toLowerCase())

    return {
      filename: candidate,
      content: formatNoteMarkdown(note),
    }
  })
}

/**
 * JSZip を用いて全付箋の Markdown ZIP Blob を生成する。
 */
export async function createMarkdownZipBlob(notes: Note[]): Promise<Blob> {
  const zip = new JSZip()
  const files = buildMarkdownZipFiles(notes)
  for (const file of files) {
    zip.file(file.filename, file.content)
  }
  return zip.generateAsync({ type: 'blob' })
}
