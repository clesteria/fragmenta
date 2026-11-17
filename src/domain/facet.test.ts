import { describe, expect, it } from 'vitest'
import { extractTagFacets, filterNotes } from './facet'
import type { Note, Tag } from '../types'

const tag = (id: string, name: string): Tag => ({ id, user_id: 'u1', name })

const makeNote = (
  id: string,
  title: string,
  content: string,
  tags: Tag[] = [],
): Note => ({
  id,
  user_id: 'u1',
  next_note_id: null,
  title,
  content,
  color: 'default',
  is_pinned: false,
  created_at: '2026-11-17T00:00:00Z',
  updated_at: '2026-11-17T00:00:00Z',
  tags,
})

const tEmpire = tag('t1', '帝国')
const tArmy = tag('t2', '軍隊')
const tMagic = tag('t3', '魔法')
const tCharacter = tag('t4', '人物')

describe('filterNotes', () => {
  const notes: Note[] = [
    makeNote('n1', '帝国第一軍団', '精鋭の重装歩兵部隊', [tEmpire, tArmy]),
    makeNote('n2', '宮廷魔導師団', '帝国に仕える魔法使い', [tEmpire, tMagic]),
    makeNote('n3', '将軍レオ', '第一軍団の指揮官', [tEmpire, tArmy, tCharacter]),
    makeNote('n4', '未整理のメモ', 'アイデアの断片', []),
  ]

  it('条件なしの場合は全付箋を返す', () => {
    const result = filterNotes(notes, {
      selectedTagIds: [],
      untaggedOnly: false,
      searchQuery: '',
    })
    expect(result.map((n) => n.id)).toEqual(['n1', 'n2', 'n3', 'n4'])
  })

  it('選択タグのAND条件で絞り込む', () => {
    const result = filterNotes(notes, {
      selectedTagIds: ['t1', 't2'],
      untaggedOnly: false,
      searchQuery: '',
    })
    expect(result.map((n) => n.id)).toEqual(['n1', 'n3'])
  })

  it('untaggedOnly が true の場合はタグなし付箋のみ返す', () => {
    const result = filterNotes(notes, {
      selectedTagIds: ['t1'],
      untaggedOnly: true,
      searchQuery: '',
    })
    expect(result.map((n) => n.id)).toEqual(['n4'])
  })

  it('searchQuery でタイトルと本文を大文字小文字区別なく部分一致検索する', () => {
    const notesWithEn = [
      ...notes,
      makeNote('n5', 'Dragon Lore', 'Ancient fire magic', [tMagic]),
    ]
    const result = filterNotes(notesWithEn, {
      selectedTagIds: [],
      untaggedOnly: false,
      searchQuery: 'DRAGON',
    })
    expect(result.map((n) => n.id)).toEqual(['n5'])
  })
})

describe('extractTagFacets', () => {
  const notes: Note[] = [
    makeNote('n1', 'A', '', [tEmpire, tArmy]),
    makeNote('n2', 'B', '', [tEmpire, tMagic]),
    makeNote('n3', 'C', '', [tEmpire, tArmy, tCharacter]),
  ]

  it('選択済みタグを除外し、出現数降順・タグ名昇順で返す', () => {
    const facets = extractTagFacets(notes, ['t1'])
    expect(facets.map((f) => ({ name: f.tag.name, count: f.count }))).toEqual([
      { name: '軍隊', count: 2 },
      { name: '人物', count: 1 },
      { name: '魔法', count: 1 },
    ])
  })
})
