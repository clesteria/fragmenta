import { describe, expect, it } from 'vitest'
import { findRelatedNotes } from './related'
import type { Note, Tag } from '../types'

const tag = (id: string, name: string): Tag => ({ id, user_id: 'u1', name })

const makeNote = (id: string, tags: Tag[], updated_at: string): Note => ({
  id,
  user_id: 'u1',
  next_note_ids: [],
  content: id,
  color: 'default',
  is_pinned: false,
  created_at: '2026-11-17T00:00:00Z',
  updated_at,
  tags,
})

const t1 = tag('t1', '帝国')
const t2 = tag('t2', '軍隊')
const t3 = tag('t3', '魔法')

describe('findRelatedNotes', () => {
  it('タグを持たない付箋の場合は空配列を返す', () => {
    const target = makeNote('target', [], '2026-11-17T00:00:00Z')
    const other = makeNote('other', [t1], '2026-11-17T01:00:00Z')
    expect(findRelatedNotes(target, [target, other])).toEqual([])
  })

  it('共通タグ数降順・updated_at降順で関連付箋を返す', () => {
    const target = makeNote('target', [t1, t2], '2026-11-17T05:00:00Z')
    const match2 = makeNote('match2', [t1, t2, t3], '2026-11-17T01:00:00Z')
    const match1Old = makeNote('match1Old', [t1], '2026-11-17T02:00:00Z')
    const match1New = makeNote('match1New', [t2], '2026-11-17T04:00:00Z')
    const noMatch = makeNote('noMatch', [t3], '2026-11-17T06:00:00Z')

    const result = findRelatedNotes(target, [
      target,
      match1Old,
      noMatch,
      match2,
      match1New,
    ])

    expect(result.map((r) => r.note.id)).toEqual([
      'match2',
      'match1New',
      'match1Old',
    ])
    expect(result[0].sharedTags.map((t) => t.name)).toEqual(['帝国', '軍隊'])

    const limited = findRelatedNotes(
      target,
      [target, match1Old, noMatch, match2, match1New],
      2,
    )
    expect(limited.map((r) => r.note.id)).toEqual(['match2', 'match1New'])
  })
})
