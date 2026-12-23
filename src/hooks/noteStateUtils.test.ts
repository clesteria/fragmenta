import { describe, expect, it } from 'vitest'
import type { Deck, DeckConditions, Note, Tag } from '../types'
import {
  buildNextDecksAfterSave,
  buildNoteOrderUpdates,
  buildReorderedDecks,
  buildReorderedHeadIds,
  extractTargetImageIds,
  resolveDeletedTagIds,
  sortDecksByOrder,
} from './noteStateUtils'

function createNote(id: string, imageId?: string | null): Note {
  return {
    id,
    user_id: 'local',
    next_note_ids: [],
    content: `note-${id}`,
    color: null,
    is_pinned: false,
    image_id: imageId ?? null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    tags: [],
  }
}

function createConditions(
  overrides: Partial<DeckConditions> = {},
): DeckConditions {
  return {
    includedTagNames: [],
    excludedTagNames: [],
    untaggedOnly: false,
    searchQuery: '',
    ...overrides,
  }
}

function createDeck(
  id: string,
  name: string,
  sortOrder?: number,
  conditions: DeckConditions = createConditions(),
): Deck {
  return {
    id,
    name,
    ...(sortOrder !== undefined ? { sort_order: sortOrder } : {}),
    conditions,
  }
}

describe('extractTargetImageIds', () => {
  const notes: Note[] = [
    createNote('n1', 'img-a'),
    createNote('n2', 'img-b'),
    createNote('n3', 'img-a'),
    createNote('n4', null),
  ]

  it('対象 ID が未指定または空配列の場合は空配列を返す', () => {
    expect(extractTargetImageIds(notes)).toEqual([])
    expect(extractTargetImageIds(notes, [])).toEqual([])
  })

  it('対象付箋が参照する画像 ID のみを重複排除して返す', () => {
    expect(extractTargetImageIds(notes, ['n1', 'n3', 'n4'])).toEqual(['img-a'])
    expect(extractTargetImageIds(notes, ['n1', 'n2', 'n3'])).toEqual([
      'img-a',
      'img-b',
    ])
  })
})

describe('sortDecksByOrder', () => {
  it('sort_order 昇順・未設定末尾・同順位は名前昇順でソートし元配列を変更しない', () => {
    const original: Deck[] = [
      createDeck('d4', 'う', undefined),
      createDeck('d2', 'い', 1),
      createDeck('d1', 'あ', 0),
      createDeck('d3', 'え', undefined),
    ]
    const sorted = sortDecksByOrder(original)
    expect(sorted.map((d) => d.id)).toEqual(['d1', 'd2', 'd4', 'd3'])
    expect(original.map((d) => d.id)).toEqual(['d4', 'd2', 'd1', 'd3'])
  })
})

describe('buildNextDecksAfterSave', () => {
  it('新規デッキは末尾に sort_order を付与して追加する', () => {
    const decks = [createDeck('d1', '既存', 0)]
    const cond = createConditions({ searchQuery: 'test' })
    const next = buildNextDecksAfterSave(decks, 'd2', '新規', cond)

    expect(next).toHaveLength(2)
    expect(next[1]).toEqual({
      id: 'd2',
      name: '新規',
      sort_order: 1,
      conditions: cond,
    })
  })

  it('既存デッキは sort_order を維持したまま名前と条件を更新する', () => {
    const decks = [createDeck('d1', '旧名', 5), createDeck('d2', '他', 6)]
    const cond = createConditions({ untaggedOnly: true })
    const next = buildNextDecksAfterSave(decks, 'd1', '新名', cond)

    expect(next[0]).toEqual({
      id: 'd1',
      name: '新名',
      sort_order: 5,
      conditions: cond,
    })
    expect(next[1]).toEqual(decks[1])
  })
})

describe('buildReorderedDecks', () => {
  const sorted = [
    createDeck('d1', 'A', 0),
    createDeck('d2', 'B', 1),
    createDeck('d3', 'C', 2),
  ]

  it('up / down で隣接要素と入れ替え sort_order を 0 から再採番する', () => {
    const movedUp = buildReorderedDecks(sorted, 'd2', 'up')
    expect(movedUp?.map((d) => [d.id, d.sort_order])).toEqual([
      ['d2', 0],
      ['d1', 1],
      ['d3', 2],
    ])

    const movedDown = buildReorderedDecks(sorted, 'd2', 'down')
    expect(movedDown?.map((d) => [d.id, d.sort_order])).toEqual([
      ['d1', 0],
      ['d3', 1],
      ['d2', 2],
    ])
  })

  it('範囲外移動や存在しない ID の場合は null を返す', () => {
    expect(buildReorderedDecks(sorted, 'd1', 'up')).toBeNull()
    expect(buildReorderedDecks(sorted, 'd3', 'down')).toBeNull()
    expect(buildReorderedDecks(sorted, 'missing', 'up')).toBeNull()
  })
})

describe('buildReorderedHeadIds', () => {
  const ordered = ['a', 'b', 'c', 'd', 'e']

  it('選択中のカードを表示順を保ったまま一塊で top / bottom / before へ移動できる', () => {
    expect(
      buildReorderedHeadIds(ordered, new Set(['d', 'b']), { type: 'top' }),
    ).toEqual(['b', 'd', 'a', 'c', 'e'])

    expect(
      buildReorderedHeadIds(ordered, new Set(['c', 'a']), { type: 'bottom' }),
    ).toEqual(['b', 'd', 'e', 'a', 'c'])

    expect(
      buildReorderedHeadIds(ordered, new Set(['d', 'b']), {
        type: 'before',
        targetId: 'e',
      }),
    ).toEqual(['a', 'c', 'b', 'd', 'e'])

    expect(
      buildReorderedHeadIds(ordered, new Set(['e']), {
        type: 'before',
        targetId: 'b',
      }),
    ).toEqual(['a', 'e', 'b', 'c', 'd'])
  })

  it('選択中自身へのドロップ・無効ターゲット・結果不変・全件選択は null を返す', () => {
    expect(
      buildReorderedHeadIds(ordered, new Set(['b', 'd']), {
        type: 'before',
        targetId: 'd',
      }),
    ).toBeNull()
    expect(
      buildReorderedHeadIds(ordered, new Set(['b']), {
        type: 'before',
        targetId: 'missing',
      }),
    ).toBeNull()
    expect(
      buildReorderedHeadIds(ordered, new Set(['a', 'b']), { type: 'top' }),
    ).toBeNull()
    expect(
      buildReorderedHeadIds(ordered, new Set(['d', 'e']), { type: 'bottom' }),
    ).toBeNull()
    expect(
      buildReorderedHeadIds(ordered, new Set(['b']), {
        type: 'before',
        targetId: 'c',
      }),
    ).toBeNull()
    expect(
      buildReorderedHeadIds(ordered, new Set(ordered), { type: 'top' }),
    ).toBeNull()
    expect(
      buildReorderedHeadIds(ordered, new Set(), { type: 'top' }),
    ).toBeNull()
  })
})

describe('buildNoteOrderUpdates', () => {
  it('並び順に沿って通しの sort_order を割り当てる', () => {
    expect(buildNoteOrderUpdates(['n2', 'n1', 'n3'])).toEqual([
      { id: 'n2', sort_order: 0 },
      { id: 'n1', sort_order: 1 },
      { id: 'n3', sort_order: 2 },
    ])
  })
})

describe('resolveDeletedTagIds', () => {
  it('大文字・小文字および前後空白を無視して一致するタグ ID の Set を返す', () => {
    const tags: Tag[] = [
      { id: 't1', user_id: 'local', name: 'Work' },
      { id: 't2', user_id: 'local', name: 'Personal' },
      { id: 't3', user_id: 'local', name: 'Idea' },
    ]
    const result = resolveDeletedTagIds(tags, [' work ', 'IDEA', ''])
    expect(Array.from(result)).toEqual(['t1', 't3'])
  })
})
