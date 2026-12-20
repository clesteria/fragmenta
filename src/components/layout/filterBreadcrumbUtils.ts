import type { MediaFilter } from '../../domain'
import type { Deck, NoteColor, Tag } from '../../types'

export interface FilterConditionsInput {
  selectedDecks: Deck[]
  excludedDecks: Deck[]
  selectedTags: Tag[]
  excludedTags: Tag[]
  untaggedOnly: boolean
  excludeUntagged: boolean
  pinnedOnly: boolean
  excludePinned: boolean
  chainedOnly: boolean
  excludeChained: boolean
  mediaFilter: MediaFilter | null
  excludedMediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  searchQuery?: string
}

/**
 * 適用中の検索・絞り込み条件数を集計する（バッジ表示用）。
 */
export function countActiveFilterConditions(
  conditions: FilterConditionsInput,
): number {
  return (
    conditions.selectedDecks.length +
    conditions.excludedDecks.length +
    conditions.selectedTags.length +
    conditions.excludedTags.length +
    (conditions.untaggedOnly ? 1 : 0) +
    (conditions.excludeUntagged ? 1 : 0) +
    (conditions.pinnedOnly ? 1 : 0) +
    (conditions.excludePinned ? 1 : 0) +
    (conditions.chainedOnly ? 1 : 0) +
    (conditions.excludeChained ? 1 : 0) +
    (conditions.mediaFilter !== null ? 1 : 0) +
    (conditions.excludedMediaFilter !== null ? 1 : 0) +
    conditions.selectedColors.length +
    conditions.excludedColors.length +
    (conditions.searchQuery && conditions.searchQuery.trim().length > 0 ? 1 : 0)
  )
}
