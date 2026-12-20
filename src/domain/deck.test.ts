import { describe, expect, it } from 'vitest'
import type { Deck, Note, Tag } from '../types'
import {
  cleanupTagFromDecks,
  filterOptionsToDeckConditions,
  getCircularRiskDeckIds,
  getReferencingDecks,
  normalizeDecks,
  removeDeckReferences,
  validateDeckLinks,
} from './deck'
import { filterNotes } from './facet'

const tag = (id: string, name: string): Tag => ({ id, user_id: 'u1', name })

const makeNote = (
  id: string,
  content: string,
  tags: Tag[] = [],
  options: { color?: Note['color']; image_id?: string } = {},
): Note => ({
  id,
  user_id: 'u1',
  next_note_ids: [],
  content,
  color: options.color ?? 'default',
  image_id: options.image_id,
  is_pinned: false,
  created_at: '2026-11-17T00:00:00Z',
  updated_at: '2026-11-17T00:00:00Z',
  tags,
})

const tWork = tag('t1', '仕事')
const tTodo = tag('t2', 'TODO')
const tDone = tag('t3', '完了')

describe('deck domain', () => {
  it('FilterNotesOptions をタグ名ベースの DeckConditions へ変換できる', () => {
    const conditions = filterOptionsToDeckConditions(
      {
        selectedTagIds: ['t1', 't2'],
        excludedTagIds: ['t3'],
        untaggedOnly: false,
        searchQuery: '確認',
        mediaFilter: 'with_image',
        selectedColors: ['blue'],
        includedDeckIds: ['d1'],
        excludedDeckIds: ['d2'],
      },
      [tWork, tTodo, tDone],
    )

    expect(conditions).toEqual({
      includedTagNames: ['仕事', 'TODO'],
      excludedTagNames: ['完了'],
      untaggedOnly: false,
      searchQuery: '確認',
      mediaFilter: 'with_image',
      selectedColors: ['blue'],
      includedDeckIds: ['d1'],
      excludedDeckIds: ['d2'],
    })
  })

  it('他デッキを includedDeckIds / excludedDeckIds に含めた多段ネスト評価ができる', () => {
    const notes: Note[] = [
      makeNote('n1', '資料確認', [tWork, tTodo]),
      makeNote('n2', '完了済み資料', [tWork, tTodo, tDone]),
      makeNote('n3', '個人メモ', [tTodo]),
      makeNote('n4', '仕事アーカイブ', [tWork, tDone]),
    ]

    const deckWork: Deck = {
      id: 'd-work',
      name: '仕事関連',
      conditions: {
        includedTagNames: ['仕事'],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
      },
    }
    const deckDone: Deck = {
      id: 'd-done',
      name: '完了済み',
      conditions: {
        includedTagNames: ['完了'],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
      },
    }
    const deckActiveWork: Deck = {
      id: 'd-active-work',
      name: '進行中の仕事',
      conditions: {
        includedTagNames: [],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
        includedDeckIds: ['d-work'],
        excludedDeckIds: ['d-done'],
      },
    }
    const deckUrgentActiveWork: Deck = {
      id: 'd-urgent',
      name: '未完了の仕事TODO',
      conditions: {
        includedTagNames: ['TODO'],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
        includedDeckIds: ['d-active-work'],
      },
    }

    const decks = [deckWork, deckDone, deckActiveWork, deckUrgentActiveWork]

    const result = filterNotes(notes, {
      selectedTagIds: [],
      untaggedOnly: false,
      searchQuery: '',
      includedDeckIds: ['d-urgent'],
      decks,
    })

    expect(result.map((n) => n.id)).toEqual(['n1'])
  })

  it('自己参照・直接循環・間接循環を検出し、循環リスク集合も算出できる', () => {
    const deckA: Deck = {
      id: 'a',
      name: 'A',
      conditions: {
        includedTagNames: [],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
        includedDeckIds: ['b'],
      },
    }
    const deckB: Deck = {
      id: 'b',
      name: 'B',
      conditions: {
        includedTagNames: [],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
        excludedDeckIds: ['c'],
      },
    }
    const deckC: Deck = {
      id: 'c',
      name: 'C',
      conditions: {
        includedTagNames: ['仕事'],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
      },
    }
    const decks = [deckA, deckB, deckC]

    // 自己参照
    expect(() => validateDeckLinks('c', ['c'], [], decks)).toThrow(
      'Cannot reference the deck itself in its conditions',
    )
    // 直接循環 (B -> A -> B)
    expect(() => validateDeckLinks('b', ['a'], [], decks)).toThrow(
      'Cannot save deck conditions with a circular reference',
    )
    // 間接循環 (C -> A -> B -> C)
    expect(() => validateDeckLinks('c', [], ['a'], decks)).toThrow(
      'Cannot save deck conditions with a circular reference',
    )

    // C を参照元にしたときに循環リスクがあるのは C 自身と A, B
    expect(getCircularRiskDeckIds('c', decks)).toEqual(new Set(['c', 'b', 'a']))

    // 逆向きでない参照（A -> C）は許可される
    expect(() => validateDeckLinks('a', ['b', 'c'], [], decks)).not.toThrow()
  })

  it('壊れた循環データが渡されても filterNotes が無限再帰せず安全に終了する', () => {
    const notes = [makeNote('n1', 'テスト', [tWork])]
    const brokenA: Deck = {
      id: 'a',
      name: 'A',
      conditions: {
        includedTagNames: [],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
        includedDeckIds: ['b'],
      },
    }
    const brokenB: Deck = {
      id: 'b',
      name: 'B',
      conditions: {
        includedTagNames: [],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
        includedDeckIds: ['a'],
      },
    }

    const result = filterNotes(notes, {
      selectedTagIds: [],
      untaggedOnly: false,
      searchQuery: '',
      includedDeckIds: ['a'],
      decks: [brokenA, brokenB],
    })

    expect(result).toEqual([])
  })

  it('デッキ削除時とタグ削除時に他デッキの参照をクリーンアップできる', () => {
    const deckA: Deck = {
      id: 'a',
      name: 'A',
      conditions: {
        includedTagNames: ['仕事', 'TODO'],
        excludedTagNames: ['完了'],
        untaggedOnly: false,
        searchQuery: '',
      },
    }
    const deckB: Deck = {
      id: 'b',
      name: 'B',
      conditions: {
        includedTagNames: [],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
        includedDeckIds: ['a'],
        excludedDeckIds: ['c'],
      },
    }
    const deckC: Deck = {
      id: 'c',
      name: 'C',
      conditions: {
        includedTagNames: ['完了'],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
      },
    }

    expect(
      getReferencingDecks([deckA, deckB, deckC], 'a').map((d) => d.id),
    ).toEqual(['b'])

    const afterDeleteA = removeDeckReferences([deckA, deckB, deckC], 'a')
    expect(afterDeleteA.map((d) => d.id)).toEqual(['b', 'c'])
    expect(afterDeleteA[0].conditions.includedDeckIds).toEqual([])
    expect(afterDeleteA[0].conditions.excludedDeckIds).toEqual(['c'])

    const afterDeleteTag = cleanupTagFromDecks([deckA, deckB], ['todo', '完了'])
    expect(afterDeleteTag[0].conditions.includedTagNames).toEqual(['仕事'])
    expect(afterDeleteTag[0].conditions.excludedTagNames).toEqual([])
  })

  it('excludeUntagged を含む条件を DeckConditions へ変換できる', () => {
    const deckCond = filterOptionsToDeckConditions(
      {
        selectedTagIds: [],
        untaggedOnly: false,
        excludeUntagged: true,
        searchQuery: '',
      },
      [],
    )
    expect(deckCond.excludeUntagged).toBe(true)
    expect(deckCond.untaggedOnly).toBe(false)
  })

  it('chainedOnly の変換と旧 without_image の互換正規化ができる', () => {
    const deckCond = filterOptionsToDeckConditions(
      {
        selectedTagIds: [],
        untaggedOnly: false,
        chainedOnly: true,
        searchQuery: '',
        mediaFilter: 'with_image',
      },
      [],
    )
    expect(deckCond.chainedOnly).toBe(true)
    expect(deckCond.mediaFilter).toBe('with_image')

    const normalized = normalizeDecks([
      {
        id: 'legacy-1',
        name: 'Legacy No Image',
        conditions: {
          includedTagNames: [],
          excludedTagNames: [],
          untaggedOnly: false,
          searchQuery: '',
          mediaFilter: 'without_image',
          excludeChained: true,
        },
      },
      {
        id: 'legacy-2',
        name: 'Legacy Exclude No Image',
        conditions: {
          includedTagNames: [],
          excludedTagNames: [],
          untaggedOnly: false,
          searchQuery: '',
          excludedMediaFilter: 'without_image',
          chainedOnly: true,
        },
      },
    ])
    expect(normalized[0].conditions.mediaFilter).toBeUndefined()
    expect(normalized[0].conditions.excludedMediaFilter).toBe('with_image')
    expect(normalized[0].conditions.excludeChained).toBe(true)

    expect(normalized[1].conditions.mediaFilter).toBe('with_image')
    expect(normalized[1].conditions.excludedMediaFilter).toBeUndefined()
    expect(normalized[1].conditions.chainedOnly).toBe(true)
  })

  it('pinnedOnly / excludePinned の変換と正規化ができる（両方指定時は pinnedOnly 優先）', () => {
    const includedCond = filterOptionsToDeckConditions(
      {
        selectedTagIds: [],
        untaggedOnly: false,
        pinnedOnly: true,
        excludePinned: true,
        searchQuery: '',
      },
      [],
    )
    expect(includedCond.pinnedOnly).toBe(true)
    expect(includedCond.excludePinned).toBeUndefined()

    const excludedCond = filterOptionsToDeckConditions(
      {
        selectedTagIds: [],
        untaggedOnly: false,
        excludePinned: true,
        searchQuery: '',
      },
      [],
    )
    expect(excludedCond.pinnedOnly).toBeUndefined()
    expect(excludedCond.excludePinned).toBe(true)

    const normalized = normalizeDecks([
      {
        id: 'pin-inc',
        name: 'Pinned Only',
        conditions: {
          includedTagNames: [],
          excludedTagNames: [],
          untaggedOnly: false,
          pinnedOnly: true,
          excludePinned: true,
          searchQuery: '',
        },
      },
      {
        id: 'pin-exc',
        name: 'Exclude Pinned',
        conditions: {
          includedTagNames: [],
          excludedTagNames: [],
          untaggedOnly: false,
          excludePinned: true,
          searchQuery: '',
        },
      },
    ])
    expect(normalized[0].conditions.pinnedOnly).toBe(true)
    expect(normalized[0].conditions.excludePinned).toBeUndefined()
    expect(normalized[1].conditions.pinnedOnly).toBeUndefined()
    expect(normalized[1].conditions.excludePinned).toBe(true)
  })
})
