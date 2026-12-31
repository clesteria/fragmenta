import { describe, expect, it } from 'vitest'
import type { Note } from '../types'
import {
  hydrateExportedNotes,
  parseExportedNotesJson,
  parseWorkspaceDataJson,
  serializeWorkspaceData,
  toExportedNotes,
  toWorkspaceRemoteMeta,
} from './workspaceData'

const makeNote = (
  id: string,
  options: {
    content?: string
    image_id?: string | null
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
  ...(options.image_id ? { image_id: options.image_id } : {}),
  created_at: '2026-11-17T20:00:00Z',
  updated_at: '2026-11-17T21:00:00Z',
  tags: (options.tagNames ?? []).map((name, idx) => ({
    id: `t-${id}-${idx}`,
    user_id: 'u1',
    name,
  })),
})

describe('workspaceData domain', () => {
  it('非正規化 JSON から Note[] と Tag[] を復元できる', () => {
    const n1 = makeNote('n1', {
      content: 'A',
      tagNames: ['設計', 'UI'],
      next_note_ids: ['n2'],
    })
    const n2 = makeNote('n2', { content: 'B', tagNames: ['UI'] })
    const json = JSON.stringify(toExportedNotes([n1, n2]))

    const parsed = parseExportedNotesJson(json)
    const hydrated = hydrateExportedNotes(parsed)

    expect(hydrated.notes).toHaveLength(2)
    expect(hydrated.tags.map((t) => t.name)).toEqual(['設計', 'UI'])
    expect(hydrated.notes[0].next_note_ids).toEqual(['n2'])
    expect(hydrated.notes[0].tags[1].id).toBe(hydrated.notes[1].tags[0].id)
  })

  it('serializeWorkspaceData と parseWorkspaceDataJson は version 3 とワークスペースメタ情報を往復できる', () => {
    const remoteMeta = toWorkspaceRemoteMeta({
      id: 'ws-remote-1',
      name: 'Remote Workspace',
      syncFilePath: 'ws-remote-1/notes.json',
      updatedAt: '2026-12-01T00:00:00.000Z',
      icon: 'code',
      accent: 'blue',
      showNoteDate: true,
      noteDateFormat: '%Y-%m-%d',
      focusNoteDateFormat: '%Y-%m-%d %H:%M:%S',
      readOnlySortBy: 'updated_at_desc',
    })
    const serialized = serializeWorkspaceData([], [], remoteMeta)
    const parsed = parseWorkspaceDataJson(serialized)

    expect(parsed.version).toBe(3)
    expect(parsed.workspace).toEqual(remoteMeta)
  })

  it('parseExportedNotesJson と parseWorkspaceDataJson は不正な image_id を拒否し、null・undefined・空文字は許容する', () => {
    const validBase = {
      id: 'n1',
      user_id: 'u1',
      content: 'ok',
      color: null,
      is_pinned: false,
      next_note_ids: [],
      tags: [],
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    }

    // 許容される値（有効 ID / null / undefined / 空文字）
    const okNotes = [
      {
        ...validBase,
        id: 'n1',
        image_id: '550e8400-e29b-41d4-a716-446655440000',
      },
      { ...validBase, id: 'n2', image_id: null },
      { ...validBase, id: 'n3' },
      { ...validBase, id: 'n4', image_id: '' },
    ]
    expect(parseExportedNotesJson(JSON.stringify(okNotes))).toHaveLength(4)
    expect(
      parseWorkspaceDataJson(JSON.stringify({ version: 3, notes: okNotes }))
        .notes,
    ).toHaveLength(4)

    // 不正な image_id は Fail-Close で拒否
    for (const badImageId of [
      '../secret',
      'a/b',
      'a\\b',
      '.hidden',
      'foo..bar',
      'bad\x00id',
      ' leading',
      'trailing ',
    ]) {
      const badNotes = [{ ...validBase, image_id: badImageId }]
      expect(() => parseExportedNotesJson(JSON.stringify(badNotes))).toThrow(
        /Invalid image ID format/,
      )
      expect(() =>
        parseWorkspaceDataJson(JSON.stringify({ version: 3, notes: badNotes })),
      ).toThrow(/Invalid image ID format/)
    }
  })
})
