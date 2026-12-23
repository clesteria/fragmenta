import { describe, expect, it } from 'vitest'
import type { Deck, TagFacet } from '../types'
import {
  SIDEBAR_BUILTIN_IDS,
  buildSidebarFocusableItems,
  findNextSidebarItemId,
  getSidebarDeckItemId,
  getSidebarTagItemId,
} from './sidebarFocus'

const EMPTY_CONDITIONS = {
  includedTagNames: [],
  excludedTagNames: [],
  untaggedOnly: false,
  searchQuery: '',
}

const BASE_DECKS: Deck[] = [
  {
    id: 'd1',
    name: 'Work',
    conditions: EMPTY_CONDITIONS,
    sort_order: 1,
  },
  {
    id: 'd2',
    name: 'Reading',
    conditions: EMPTY_CONDITIONS,
    sort_order: 2,
  },
]

const BASE_TAG_FACETS: TagFacet[] = [
  {
    tag: { id: 't-normal', name: 'beta', user_id: 'u1' },
    count: 2,
  },
  {
    tag: { id: 't-pinned', name: 'alpha', user_id: 'u1' },
    count: 5,
  },
]

describe('buildSidebarFocusableItems', () => {
  it('Untagged → Pinned → Chained → Image → Decks → Pinned Tags → Normal Tags の順に構築する', () => {
    const items = buildSidebarFocusableItems({
      untaggedCount: 1,
      pinnedCount: 2,
      pinnedOnly: false,
      excludePinned: false,
      chainedCount: 3,
      chainedOnly: false,
      excludeChained: false,
      imageCount: 4,
      hasImageFilter: false,
      excludeImageFilter: false,
      decks: BASE_DECKS,
      tagFacets: BASE_TAG_FACETS,
    })

    expect(items.map((item) => item.id)).toEqual([
      SIDEBAR_BUILTIN_IDS.untagged,
      SIDEBAR_BUILTIN_IDS.pinned,
      SIDEBAR_BUILTIN_IDS.chained,
      SIDEBAR_BUILTIN_IDS.image,
      getSidebarDeckItemId('d1'),
      getSidebarDeckItemId('d2'),
      getSidebarTagItemId('t-normal'),
      getSidebarTagItemId('t-pinned'),
    ])
  })

  it('0 件かつ非アクティブの組み込みフィルタはスキップし、アクティブなら残す', () => {
    const items = buildSidebarFocusableItems({
      untaggedCount: 0,
      pinnedCount: 0,
      pinnedOnly: true,
      excludePinned: false,
      chainedCount: 0,
      chainedOnly: false,
      excludeChained: false,
      imageCount: 0,
      hasImageFilter: false,
      excludeImageFilter: true,
      decks: [],
      tagFacets: [],
    })

    expect(items.map((item) => item.id)).toEqual([
      SIDEBAR_BUILTIN_IDS.pinned,
      SIDEBAR_BUILTIN_IDS.image,
    ])
  })

  it('includedDeckIds / excludedDeckIds に含まれる Deck を除外する', () => {
    const items = buildSidebarFocusableItems({
      untaggedCount: 0,
      pinnedCount: 0,
      pinnedOnly: false,
      excludePinned: false,
      chainedCount: 0,
      chainedOnly: false,
      excludeChained: false,
      imageCount: 0,
      hasImageFilter: false,
      excludeImageFilter: false,
      decks: BASE_DECKS,
      includedDeckIds: ['d1'],
      excludedDeckIds: ['d2'],
      tagFacets: [],
    })

    expect(items).toEqual([])
  })

  it('matchingDeckIds が指定されている場合は一致しない Deck を除外する', () => {
    const items = buildSidebarFocusableItems({
      untaggedCount: 0,
      pinnedCount: 0,
      pinnedOnly: false,
      excludePinned: false,
      chainedCount: 0,
      chainedOnly: false,
      excludeChained: false,
      imageCount: 0,
      hasImageFilter: false,
      excludeImageFilter: false,
      decks: BASE_DECKS,
      matchingDeckIds: new Set(['d2']),
      tagFacets: [],
    })

    expect(items.map((item) => item.id)).toEqual([getSidebarDeckItemId('d2')])
  })
})

describe('findNextSidebarItemId', () => {
  const ids = ['a', 'b', 'c']

  it('空配列では null を返す', () => {
    expect(findNextSidebarItemId([], null, 'down')).toBeNull()
    expect(findNextSidebarItemId([], 'a', 'up')).toBeNull()
  })

  it('未選択・消失時は down で先頭、up で末尾を返す', () => {
    expect(findNextSidebarItemId(ids, null, 'down')).toBe('a')
    expect(findNextSidebarItemId(ids, null, 'up')).toBe('c')
    expect(findNextSidebarItemId(ids, 'missing', 'down')).toBe('a')
    expect(findNextSidebarItemId(ids, 'missing', 'up')).toBe('c')
  })

  it('上下に移動し、端を超えた場合は null を返す', () => {
    expect(findNextSidebarItemId(ids, 'a', 'down')).toBe('b')
    expect(findNextSidebarItemId(ids, 'b', 'up')).toBe('a')
    expect(findNextSidebarItemId(ids, 'a', 'up')).toBeNull()
    expect(findNextSidebarItemId(ids, 'c', 'down')).toBeNull()
  })
})
