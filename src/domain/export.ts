import JSZip from 'jszip'
import type { Note, NoteColor } from '../types'

/** JSON エクスポート時の非正規化付箋オブジェクト */
export interface ExportedNote {
  id: string
  user_id: string
  title: string
  content: string
  color: NoteColor | null
  is_pinned: boolean
  next_note_id: string | null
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
 * 付箋配列を非正規化JSON文字列へ変換する。
 */
export function buildJsonExport(notes: Note[]): string {
  const exported: ExportedNote[] = notes.map((note) => ({
    id: note.id,
    user_id: note.user_id,
    title: note.title,
    content: note.content,
    color: note.color,
    is_pinned: note.is_pinned,
    next_note_id: note.next_note_id,
    tags: note.tags.map((t) => t.name),
    created_at: note.created_at,
    updated_at: note.updated_at,
  }))
  return JSON.stringify(exported, null, 2)
}

/**
 * 1つの付箋を YAML Frontmatter 付き Markdown テキストへ変換する。
 */
export function formatNoteMarkdown(note: Note): string {
  const tagList = note.tags.map((t) => JSON.stringify(t.name)).join(', ')
  const nextNoteField =
    note.next_note_id !== null ? JSON.stringify(note.next_note_id) : 'null'

  const lines = [
    '---',
    `id: ${JSON.stringify(note.id)}`,
    `title: ${JSON.stringify(note.title)}`,
    `tags: [${tagList}]`,
    `next_note_id: ${nextNoteField}`,
    `created_at: ${JSON.stringify(note.created_at)}`,
    `updated_at: ${JSON.stringify(note.updated_at)}`,
    '---',
    note.content,
  ]

  return lines.join('\n')
}

/**
 * ZIP 内に格納するファイル名と Markdown 本文のペア配列を生成する。
 * 同名タイトルが重複する場合は ID 先頭8文字を付与して衝突を回避する。
 */
export function buildMarkdownZipFiles(
  notes: Note[],
): Array<{ filename: string; content: string }> {
  const usedNames = new Set<string>()

  return notes.map((note) => {
    const baseName = sanitizeFilename(note.title) || note.id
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
