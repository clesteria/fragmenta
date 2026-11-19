import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import type { Note } from '../types'
import {
  buildJsonExport,
  buildMarkdownZipFiles,
  createMarkdownZipBlob,
  formatNoteMarkdown,
  hydrateExportedNotes,
  parseExportedNotesJson,
} from './export'

const makeNote = (
  id: string,
  options: {
    content?: string
    next_note_ids?: string[]
    tagNames?: string[]
  } = {},
): Note => ({
  id,
  user_id: 'u1',
  next_note_ids: options.next_note_ids ?? [],
  content: options.content ?? '本文テスト',
  color: 'default',
  is_pinned: false,
  created_at: '2026-11-17T20:00:00Z',
  updated_at: '2026-11-17T21:00:00Z',
  tags: (options.tagNames ?? []).map((name, idx) => ({
    id: `t-${id}-${idx}`,
    user_id: 'u1',
    name,
  })),
})

describe('export domain', () => {
  it('tags を string[] に非正規化した JSON を生成する', () => {
    const n1 = makeNote('11111111-aaaa-bbbb-cccc-000000000001', {
      content: '概要メモ',
      next_note_ids: ['22222222-aaaa-bbbb-cccc-000000000002'],
      tagNames: ['設計', 'UI'],
    })

    const parsed = JSON.parse(buildJsonExport([n1])) as Array<{
      id: string
      tags: string[]
      next_note_ids: string[]
    }>

    expect(parsed).toHaveLength(1)
    expect(parsed[0].id).toBe(n1.id)
    expect(parsed[0].tags).toEqual(['設計', 'UI'])
    expect(parsed[0].next_note_ids).toEqual([
      '22222222-aaaa-bbbb-cccc-000000000002',
    ])
  })

  it('YAML Frontmatter 付きの Markdown テキストを生成する', () => {
    const n1 = makeNote('note-1', {
      content: '# 見出し\n本文',
      next_note_ids: ['note-2', 'note-3'],
      tagNames: ['設定', '調査'],
    })

    const md = formatNoteMarkdown(n1)
    expect(md).toBe(
      [
        '---',
        'id: "note-1"',
        'tags: ["設定", "調査"]',
        'next_note_ids: ["note-2", "note-3"]',
        'created_at: "2026-11-17T20:00:00Z"',
        'updated_at: "2026-11-17T21:00:00Z"',
        '---',
        '# 見出し',
        '本文',
      ].join('\n'),
    )
  })

  it('本文先頭からファイル名を生成し、重複回避して ZIP Blob を作れる', async () => {
    const n1 = makeNote('11111111-0000-0000-0000-000000000001', {
      content: '設計/調査:メモ\n詳細',
    })
    const n2 = makeNote('22222222-0000-0000-0000-000000000002', {
      content: '設計/調査:メモ',
    })
    const n3 = makeNote('33333333-0000-0000-0000-000000000003', {
      content: '',
    })

    const files = buildMarkdownZipFiles([n1, n2, n3])
    expect(files.map((f) => f.filename)).toEqual([
      '設計_調査_メモ.md',
      '設計_調査_メモ_22222222.md',
      '33333333-0000-0000-0000-000000000003.md',
    ])

    const blob = await createMarkdownZipBlob([n1, n2, n3])
    const loaded = await JSZip.loadAsync(await blob.arrayBuffer())
    expect(Object.keys(loaded.files).sort()).toEqual([
      '33333333-0000-0000-0000-000000000003.md',
      '設計_調査_メモ.md',
      '設計_調査_メモ_22222222.md',
    ])
  })

  it('非正規化 JSON から Note[] と Tag[] を復元できる', () => {
    const n1 = makeNote('n1', {
      content: 'A',
      tagNames: ['設計', 'UI'],
      next_note_ids: ['n2'],
    })
    const n2 = makeNote('n2', { content: 'B', tagNames: ['UI'] })
    const json = buildJsonExport([n1, n2])

    const parsed = parseExportedNotesJson(json)
    const hydrated = hydrateExportedNotes(parsed)

    expect(hydrated.notes).toHaveLength(2)
    expect(hydrated.tags.map((t) => t.name)).toEqual(['設計', 'UI'])
    expect(hydrated.notes[0].next_note_ids).toEqual(['n2'])
    expect(hydrated.notes[0].tags[1].id).toBe(hydrated.notes[1].tags[0].id)
  })
})
