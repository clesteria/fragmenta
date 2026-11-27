import type { Deck, DeckConditions, Note, Tag } from '../types'

/**
 * 削除 Undo スナップショット用に、指定された付箋群が参照している一意な画像 ID を抽出する。
 */
export function extractTargetImageIds(
  notes: Note[],
  targetNoteIds?: string[],
): string[] {
  if (!targetNoteIds || targetNoteIds.length === 0) return []
  const targetSet = new Set(targetNoteIds)
  return Array.from(
    new Set(
      notes
        .filter((n) => targetSet.has(n.id) && Boolean(n.image_id))
        .map((n) => n.image_id as string),
    ),
  )
}

/**
 * デッキ一覧を sort_order 昇順・名前昇順でソートする。
 */
export function sortDecksByOrder(decks: Deck[]): Deck[] {
  return [...decks].sort((a, b) => {
    const orderA = a.sort_order ?? Number.MAX_SAFE_INTEGER
    const orderB = b.sort_order ?? Number.MAX_SAFE_INTEGER
    if (orderA !== orderB) return orderA - orderB
    return a.name.localeCompare(b.name, 'ja')
  })
}

/**
 * デッキ保存（新規追加または既存更新）後のデッキ配列を構築する。
 */
export function buildNextDecksAfterSave(
  decks: Deck[],
  targetId: string,
  name: string,
  conditions: DeckConditions,
): Deck[] {
  const exists = decks.some((d) => d.id === targetId)
  if (exists) {
    return decks.map((d) =>
      d.id === targetId ? { ...d, name, conditions } : d,
    )
  }
  return [
    ...decks,
    {
      id: targetId,
      name,
      sort_order: decks.length,
      conditions,
    },
  ]
}

/**
 * デッキの表示順を上下に 1 つ移動し、再採番したデッキ配列を返す。移動不可時は null を返す。
 */
export function buildReorderedDecks(
  sortedDecks: Deck[],
  deckId: string,
  direction: 'up' | 'down',
): Deck[] | null {
  const ordered = [...sortedDecks]
  const idx = ordered.findIndex((d) => d.id === deckId)
  if (idx < 0) return null
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1
  if (targetIdx < 0 || targetIdx >= ordered.length) return null
  const [moved] = ordered.splice(idx, 1)
  ordered.splice(targetIdx, 0, moved)
  return ordered.map((d, i) => ({ ...d, sort_order: i }))
}

/**
 * 付箋の並び替え操作からリポジトリ更新用の sort_order 配列を生成する。
 */
export function buildNoteOrderUpdates(
  group: 'pinned' | 'normal',
  orderedHeadIds: string[],
): Array<{ id: string; sort_order?: number; pinned_sort_order?: number }> {
  return orderedHeadIds.map((id, index) =>
    group === 'pinned'
      ? { id, pinned_sort_order: index }
      : { id, sort_order: index },
  )
}

/**
 * 削除対象タグ名（大文字・小文字無視）に一致するタグ ID の集合を返す。
 */
export function resolveDeletedTagIds(
  tags: Tag[],
  tagNames: string[],
): Set<string> {
  const deletedKeys = new Set(
    tagNames.map((n) => n.trim().toLowerCase()).filter(Boolean),
  )
  return new Set(
    tags
      .filter((t) => deletedKeys.has(t.name.trim().toLowerCase()))
      .map((t) => t.id),
  )
}
