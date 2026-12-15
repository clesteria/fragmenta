import type { Deck, DeckConditions, MediaFilter, Tag } from '../types'
import { deduplicateIds } from './chain'
import type { FilterNotesOptions } from './facet'
import { createLocalizedError } from './localizedError'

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
 * 旧 `without_image` 形式を含むメディアフィルタを `'with_image'` ベースへ互換正規化する。
 */
function normalizeMediaPair(
  rawInclude: unknown,
  rawExclude: unknown,
): {
  mediaFilter?: MediaFilter
  excludedMediaFilter?: MediaFilter
} {
  let mediaFilter: MediaFilter | undefined
  let excludedMediaFilter: MediaFilter | undefined

  if (rawInclude === 'with_image') {
    mediaFilter = 'with_image'
  } else if (rawInclude === 'without_image') {
    excludedMediaFilter = 'with_image'
  }

  if (rawExclude === 'with_image') {
    if (!mediaFilter) {
      excludedMediaFilter = 'with_image'
    }
  } else if (rawExclude === 'without_image') {
    if (!excludedMediaFilter) {
      mediaFilter = 'with_image'
    }
  }

  return {
    ...(mediaFilter ? { mediaFilter } : {}),
    ...(excludedMediaFilter ? { excludedMediaFilter } : {}),
  }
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
  const normalizedMedia = normalizeMediaPair(
    options.mediaFilter,
    options.excludedMediaFilter,
  )

  return {
    includedTagNames,
    excludedTagNames,
    untaggedOnly: options.untaggedOnly,
    ...(options.excludeUntagged && !options.untaggedOnly
      ? { excludeUntagged: true }
      : {}),
    ...(options.chainedOnly ? { chainedOnly: true } : {}),
    ...(options.excludeChained && !options.chainedOnly
      ? { excludeChained: true }
      : {}),
    searchQuery: options.searchQuery,
    ...normalizedMedia,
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
  const tagIdByName = new Map(tags.map((t) => [normalizeTagName(t.name), t.id]))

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
  const normalizedMedia = normalizeMediaPair(
    conditions.mediaFilter,
    conditions.excludedMediaFilter,
  )

  return {
    selectedTagIds,
    excludedTagIds,
    untaggedOnly: conditions.untaggedOnly,
    excludeUntagged: Boolean(conditions.excludeUntagged),
    chainedOnly: Boolean(conditions.chainedOnly),
    excludeChained:
      Boolean(conditions.excludeChained) && !conditions.chainedOnly,
    searchQuery: conditions.searchQuery,
    mediaFilter: normalizedMedia.mediaFilter ?? null,
    excludedMediaFilter: normalizedMedia.excludedMediaFilter ?? null,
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
    throw createLocalizedError({
      en: 'Cannot reference the deck itself in its conditions',
      ja: '自分自身をデッキ条件に指定することはできません',
    })
  }

  const riskIds = getCircularRiskDeckIds(deckId, allDecks)
  for (const refId of allRefs) {
    if (riskIds.has(refId)) {
      throw createLocalizedError({
        en: 'Cannot save deck conditions with a circular reference',
        ja: '循環参照となるデッキの組み合わせは指定できません',
      })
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

/**
 * タグリネーム・統合時に、全デッキの includedTagNames / excludedTagNames 内の対象タグ名を置換し重複除去する。
 */
export function replaceTagInDecks(
  decks: Deck[],
  oldTagName: string,
  newTagName: string,
): Deck[] {
  const oldKey = normalizeTagName(oldTagName)
  const trimmedNew = newTagName.trim()
  if (!oldKey || !trimmedNew) return decks

  const replaceList = (names: string[]): string[] =>
    deduplicateNames(
      names.map((name) =>
        normalizeTagName(name) === oldKey ? trimmedNew : name,
      ),
    )

  return decks.map((deck) => ({
    ...deck,
    conditions: {
      ...deck.conditions,
      includedTagNames: replaceList(deck.conditions.includedTagNames),
      excludedTagNames: replaceList(deck.conditions.excludedTagNames),
    },
  }))
}

/**
 * 未知の入力（JSON / localStorage / リモート取得値）から有効な Deck[] を正規化・サニタイズする。
 */
export function normalizeDecks(raw: unknown): Deck[] {
  if (!Array.isArray(raw)) return []
  const seenIds = new Set<string>()
  const result: Deck[] = []

  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue
    const obj = item as Partial<Deck>
    if (typeof obj.id !== 'string' || !obj.id.trim()) continue
    if (typeof obj.name !== 'string' || !obj.name.trim()) continue
    if (seenIds.has(obj.id)) continue
    seenIds.add(obj.id)

    const rawCond = (obj.conditions ?? {}) as Partial<DeckConditions>
    const toStringArray = (val: unknown): string[] =>
      Array.isArray(val)
        ? val.filter(
            (v): v is string => typeof v === 'string' && v.trim().length > 0,
          )
        : []

    const conditions: DeckConditions = {
      includedTagNames: deduplicateNames(
        toStringArray(rawCond.includedTagNames),
      ),
      excludedTagNames: deduplicateNames(
        toStringArray(rawCond.excludedTagNames),
      ),
      untaggedOnly: Boolean(rawCond.untaggedOnly),
      ...(rawCond.excludeUntagged && !rawCond.untaggedOnly
        ? { excludeUntagged: true }
        : {}),
      ...(rawCond.chainedOnly ? { chainedOnly: true } : {}),
      ...(rawCond.excludeChained && !rawCond.chainedOnly
        ? { excludeChained: true }
        : {}),
      searchQuery:
        typeof rawCond.searchQuery === 'string' ? rawCond.searchQuery : '',
      ...normalizeMediaPair(rawCond.mediaFilter, rawCond.excludedMediaFilter),
      ...(Array.isArray(rawCond.selectedColors) &&
      rawCond.selectedColors.length > 0
        ? { selectedColors: rawCond.selectedColors }
        : {}),
      ...(Array.isArray(rawCond.excludedColors) &&
      rawCond.excludedColors.length > 0
        ? { excludedColors: rawCond.excludedColors }
        : {}),
      ...(Array.isArray(rawCond.includedDeckIds) &&
      rawCond.includedDeckIds.length > 0
        ? {
            includedDeckIds: deduplicateIds(
              toStringArray(rawCond.includedDeckIds),
            ),
          }
        : {}),
      ...(Array.isArray(rawCond.excludedDeckIds) &&
      rawCond.excludedDeckIds.length > 0
        ? {
            excludedDeckIds: deduplicateIds(
              toStringArray(rawCond.excludedDeckIds),
            ),
          }
        : {}),
    }

    result.push({
      id: obj.id,
      name: obj.name.trim(),
      ...(typeof obj.sort_order === 'number' && Number.isFinite(obj.sort_order)
        ? { sort_order: obj.sort_order }
        : {}),
      conditions,
    })
  }

  return result
}
