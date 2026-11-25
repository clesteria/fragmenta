import type { Deck, DeckConditions, Tag } from '../types'
import { deduplicateIds } from './chain'
import type { FilterNotesOptions } from './facet'

function normalizeTagName(name: string): string {
  return name.trim().toLowerCase()
}

function deduplicateNames(names: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const name of names) {
    const trimmed = name.trim()
    const normalized = trimmed.toLowerCase()
    if (trimmed && !seen.has(normalized)) {
      seen.add(normalized)
      result.push(trimmed)
    }
  }
  return result
}

/**
 * FilterNotesOptions（UIの現在フィルタ状態）を永続化用の DeckConditions（タグ名ベース）へ変換する。
 */
export function filterOptionsToDeckConditions(
  options: FilterNotesOptions,
  tags: Tag[],
): DeckConditions {
  const tagById = new Map(tags.map((t) => [t.id, t.name]))

  const includedTagNames = deduplicateNames(
    options.selectedTagIds
      .map((id) => tagById.get(id))
      .filter((name): name is string => Boolean(name)),
  )
  const excludedTagNames = deduplicateNames(
    (options.excludedTagIds ?? [])
      .map((id) => tagById.get(id))
      .filter((name): name is string => Boolean(name)),
  )

  return {
    includedTagNames,
    excludedTagNames,
    untaggedOnly: options.untaggedOnly,
    searchQuery: options.searchQuery,
    ...(options.mediaFilter ? { mediaFilter: options.mediaFilter } : {}),
    ...(options.excludedMediaFilter
      ? { excludedMediaFilter: options.excludedMediaFilter }
      : {}),
    ...(options.selectedColors && options.selectedColors.length > 0
      ? { selectedColors: [...options.selectedColors] }
      : {}),
    ...(options.excludedColors && options.excludedColors.length > 0
      ? { excludedColors: [...options.excludedColors] }
      : {}),
    ...(options.includedDeckIds && options.includedDeckIds.length > 0
      ? { includedDeckIds: deduplicateIds(options.includedDeckIds) }
      : {}),
    ...(options.excludedDeckIds && options.excludedDeckIds.length > 0
      ? { excludedDeckIds: deduplicateIds(options.excludedDeckIds) }
      : {}),
  }
}

/**
 * 永続化用の DeckConditions（タグ名ベース）を FilterNotesOptions へ変換する。
 */
export function deckConditionsToFilterOptions(
  conditions: DeckConditions,
  tags: Tag[],
): FilterNotesOptions {
  const tagIdByName = new Map(
    tags.map((t) => [normalizeTagName(t.name), t.id]),
  )

  const selectedTagIds = deduplicateIds(
    conditions.includedTagNames
      .map((name) => tagIdByName.get(normalizeTagName(name)))
      .filter((id): id is string => Boolean(id)),
  )
  const excludedTagIds = deduplicateIds(
    conditions.excludedTagNames
      .map((name) => tagIdByName.get(normalizeTagName(name)))
      .filter((id): id is string => Boolean(id)),
  )

  return {
    selectedTagIds,
    excludedTagIds,
    untaggedOnly: conditions.untaggedOnly,
    searchQuery: conditions.searchQuery,
    mediaFilter: conditions.mediaFilter ?? null,
    excludedMediaFilter: conditions.excludedMediaFilter ?? null,
    selectedColors: [...(conditions.selectedColors ?? [])],
    excludedColors: [...(conditions.excludedColors ?? [])],
    includedDeckIds: [...(conditions.includedDeckIds ?? [])],
    excludedDeckIds: [...(conditions.excludedDeckIds ?? [])],
  }
}

/**
 * 対象デッキが条件として参照すると循環参照（または自己参照）になるデッキID集合を返す。
 * 逆辺グラフを辿り、targetDeckId へ到達可能な全ノードを収集する。
 */
export function getCircularRiskDeckIds(
  targetDeckId: string,
  allDecks: Deck[],
): Set<string> {
  const reverseRefs = new Map<string, string[]>()
  for (const deck of allDecks) {
    if (deck.id === targetDeckId) continue
    const refs = [
      ...(deck.conditions.includedDeckIds ?? []),
      ...(deck.conditions.excludedDeckIds ?? []),
    ]
    for (const refId of refs) {
      const list = reverseRefs.get(refId) ?? []
      list.push(deck.id)
      reverseRefs.set(refId, list)
    }
  }

  const riskIds = new Set<string>([targetDeckId])
  const queue: string[] = [targetDeckId]
  while (queue.length > 0) {
    const current = queue.shift()!
    const parents = reverseRefs.get(current) ?? []
    for (const parentId of parents) {
      if (!riskIds.has(parentId)) {
        riskIds.add(parentId)
        queue.push(parentId)
      }
    }
  }

  return riskIds
}

/**
 * デッキ参照（includedDeckIds / excludedDeckIds）に自己参照や循環参照がないか検証する。
 */
export function validateDeckLinks(
  deckId: string,
  includedDeckIds: string[],
  excludedDeckIds: string[],
  allDecks: Deck[],
): void {
  const allRefs = [...includedDeckIds, ...excludedDeckIds]
  if (allRefs.includes(deckId)) {
    throw new Error('自分自身をデッキ条件に指定することはできません')
  }

  const riskIds = getCircularRiskDeckIds(deckId, allDecks)
  for (const refId of allRefs) {
    if (riskIds.has(refId)) {
      throw new Error('循環参照となるデッキの組み合わせは指定できません')
    }
  }
}

/**
 * 指定デッキを includedDeckIds または excludedDeckIds に参照している他デッキ一覧を返す。
 */
export function getReferencingDecks(
  decks: Deck[],
  targetDeckId: string,
): Deck[] {
  return decks.filter((deck) => {
    if (deck.id === targetDeckId) return false
    const included = deck.conditions.includedDeckIds ?? []
    const excluded = deck.conditions.excludedDeckIds ?? []
    return included.includes(targetDeckId) || excluded.includes(targetDeckId)
  })
}

/**
 * デッキ削除時に、全デッキの条件から該当デッキIDの参照を除去する。
 */
export function removeDeckReferences(
  decks: Deck[],
  deletedDeckId: string,
): Deck[] {
  return decks
    .filter((deck) => deck.id !== deletedDeckId)
    .map((deck) => {
      const nextIncluded = (deck.conditions.includedDeckIds ?? []).filter(
        (id) => id !== deletedDeckId,
      )
      const nextExcluded = (deck.conditions.excludedDeckIds ?? []).filter(
        (id) => id !== deletedDeckId,
      )
      return {
        ...deck,
        conditions: {
          ...deck.conditions,
          includedDeckIds: nextIncluded,
          excludedDeckIds: nextExcluded,
        },
      }
    })
}

/**
 * タグ削除時に、全デッキの includedTagNames / excludedTagNames から削除されたタグ名を除去する。
 */
export function cleanupTagFromDecks(
  decks: Deck[],
  deletedTagNames: string[],
): Deck[] {
  const deletedSet = new Set(deletedTagNames.map(normalizeTagName))
  if (deletedSet.size === 0) return decks

  return decks.map((deck) => ({
    ...deck,
    conditions: {
      ...deck.conditions,
      includedTagNames: deck.conditions.includedTagNames.filter(
        (name) => !deletedSet.has(normalizeTagName(name)),
      ),
      excludedTagNames: deck.conditions.excludedTagNames.filter(
        (name) => !deletedSet.has(normalizeTagName(name)),
      ),
    },
  }))
}
