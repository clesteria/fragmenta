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
    title?: string
    content?: string
    next_note_id?: string | null
    tagNames?: string[]
  } = {},
): Note => ({
  id,
  user_id: 'u1',
  next_note_id: options.next_note_id ?? null,
  title: options.title ?? '',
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
      title: '帝国軍',
      content: '概要',
      next_note_id: '22222222-aaaa-bbbb-cccc-000000000002',
      tagNames: ['帝国', '軍事'],
    })

    const parsed = JSON.parse(buildJsonExport([n1])) as Array<{
      id: string
      tags: string[]
      next_note_id: string | null
    }>

    expect(parsed).toHaveLength(1)
    expect(parsed[0].id).toBe(n1.id)
    expect(parsed[0].tags).toEqual(['帝国', '軍事'])
    expect(parsed[0].next_note_id).toBe('22222222-aaaa-bbbb-cccc-000000000002')
  })

  it('YAML Frontmatter 付きの Markdown テキストを生成する', () => {
    const n1 = makeNote('note-1', {
      title: 'テスト "タイトル"',
      content: '# 見出し\n本文',
      next_note_id: null,
      tagNames: ['設定', '魔法'],
    })

    const md = formatNoteMarkdown(n1)
    expect(md).toBe(
      [
        '---',
        'id: "note-1"',
        'title: "テスト \\"タイトル\\""',
        'tags: ["設定", "魔法"]',
        'next_note_id: null',
        'created_at: "2026-11-17T20:00:00Z"',
        'updated_at: "2026-11-17T21:00:00Z"',
        '---',
        '# 見出し',
        '本文',
      ].join('\n'),
    )
  })

  it('ファイル名サニタイズと重複回避を行い、ZIP Blob を生成できる', async () => {
    const n1 = makeNote('11111111-0000-0000-0000-000000000001', {
      title: '帝国/軍制:メモ',
    })
    const n2 = makeNote('22222222-0000-0000-0000-000000000002', {
      title: '帝国/軍制:メモ',
    })
    const n3 = makeNote('33333333-0000-0000-0000-000000000003', {
      title: '',
    })

    const files = buildMarkdownZipFiles([n1, n2, n3])
    expect(files.map((f) => f.filename)).toEqual([
      '帝国_軍制_メモ.md',
      '帝国_軍制_メモ_22222222.md',
      '33333333-0000-0000-0000-000000000003.md',
    ])

    const blob = await createMarkdownZipBlob([n1, n2, n3])
    const loaded = await JSZip.loadAsync(await blob.arrayBuffer())
    expect(Object.keys(loaded.files).sort()).toEqual([
      '33333333-0000-0000-0000-000000000003.md',
      '帝国_軍制_メモ.md',
      '帝国_軍制_メモ_22222222.md',
    ])
  })

  it('非正規化 JSON から Note[] と Tag[] を復元できる', () => {
    const n1 = makeNote('n1', { title: 'A', tagNames: ['帝国', '魔法'] })
    const n2 = makeNote('n2', { title: 'B', tagNames: ['魔法'] })
    const json = buildJsonExport([n1, n2])

    const parsed = parseExportedNotesJson(json)
    const hydrated = hydrateExportedNotes(parsed)

    expect(hydrated.notes).toHaveLength(2)
    expect(hydrated.tags.map((t) => t.name)).toEqual(['帝国', '魔法'])
    expect(hydrated.notes[0].tags[1].id).toBe(hydrated.notes[1].tags[0].id)
  })
})
