import type { Deck, TagFacet } from '../types'

export type BuiltinFilterId = 'untagged' | 'pinned' | 'chained' | 'image'

export type SidebarFocusItem =
  | { id: string; kind: 'builtinFilter'; filter: BuiltinFilterId }
  | { id: string; kind: 'deck'; deckId: string }
  | {
      id: string
      kind: 'tag'
      tagId: string
      tagName: string
      isPinned: boolean
    }

export interface SidebarFocusableItemsInput {
  untaggedCount: number
  pinnedCount: number
  pinnedOnly: boolean
  excludePinned: boolean
  chainedCount: number
  chainedOnly: boolean
  excludeChained: boolean
  imageCount: number
  hasImageFilter: boolean
  excludeImageFilter: boolean
  decks: readonly Deck[]
  includedDeckIds?: readonly string[]
  excludedDeckIds?: readonly string[]
  tagFacets: readonly TagFacet[]
}

export const SIDEBAR_BUILTIN_IDS = {
  untagged: 'builtin:untagged',
  pinned: 'builtin:pinned',
  chained: 'builtin:chained',
  image: 'builtin:image',
} as const satisfies Record<BuiltinFilterId, string>

export function getSidebarDeckItemId(deckId: string): string {
  return `deck:${deckId}`
}

export function getSidebarTagItemId(tagId: string): string {
  return `tag:${tagId}`
}

/**
 * サイドバー内で ↑ / ↓ 巡回可能な項目を上から順（組み込みフィルタ → Decks → Tags）に構築する。
 * 0 件で非表示の Untagged や disabled の組み込みフィルタは除外する。
 */
export function buildSidebarFocusableItems(
  input: SidebarFocusableItemsInput,
): SidebarFocusItem[] {
  const items: SidebarFocusItem[] = []

  if (input.untaggedCount > 0) {
    items.push({
      id: SIDEBAR_BUILTIN_IDS.untagged,
      kind: 'builtinFilter',
      filter: 'untagged',
    })
  }

  const isPinnedActive = input.pinnedOnly || input.excludePinned
  if (isPinnedActive || input.pinnedCount > 0) {
    items.push({
      id: SIDEBAR_BUILTIN_IDS.pinned,
      kind: 'builtinFilter',
      filter: 'pinned',
    })
  }

  const isChainedActive = input.chainedOnly || input.excludeChained
  if (isChainedActive || input.chainedCount > 0) {
    items.push({
      id: SIDEBAR_BUILTIN_IDS.chained,
      kind: 'builtinFilter',
      filter: 'chained',
    })
  }

  const isImageActive = input.hasImageFilter || input.excludeImageFilter
  if (isImageActive || input.imageCount > 0) {
    items.push({
      id: SIDEBAR_BUILTIN_IDS.image,
      kind: 'builtinFilter',
      filter: 'image',
    })
  }

  const selectedDeckIds = new Set([
    ...(input.includedDeckIds ?? []),
    ...(input.excludedDeckIds ?? []),
  ])
  for (const deck of input.decks) {
    if (selectedDeckIds.has(deck.id)) continue
    items.push({
      id: getSidebarDeckItemId(deck.id),
      kind: 'deck',
      deckId: deck.id,
    })
  }

  const pinnedFacets = input.tagFacets.filter((f) => f.isPinned)
  const unpinnedFacets = input.tagFacets.filter((f) => !f.isPinned)
  for (const facet of [...pinnedFacets, ...unpinnedFacets]) {
    items.push({
      id: getSidebarTagItemId(facet.tag.id),
      kind: 'tag',
      tagId: facet.tag.id,
      tagName: facet.tag.name,
      isPinned: facet.isPinned,
    })
  }

  return items
}

/**
 * サイドバー項目の ID 配列内で上下（up / down）移動先の ID を返す。
 * 未選択・消失時は down で先頭、up で末尾を返す。端を超えた場合は null を返す。
 */
export function findNextSidebarItemId(
  orderedIds: readonly string[],
  currentId: string | null,
  direction: 'up' | 'down',
): string | null {
  if (orderedIds.length === 0) return null
  if (currentId === null) {
    return direction === 'down'
      ? orderedIds[0]
      : orderedIds[orderedIds.length - 1]
  }
  const index = orderedIds.indexOf(currentId)
  if (index === -1) {
    return direction === 'down'
      ? orderedIds[0]
      : orderedIds[orderedIds.length - 1]
  }
  const nextIndex = direction === 'down' ? index + 1 : index - 1
  if (nextIndex < 0 || nextIndex >= orderedIds.length) {
    return null
  }
  return orderedIds[nextIndex]
}
