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

export type CardMoveTarget =
  | { type: 'top' }
  | { type: 'bottom' }
  | { type: 'before'; targetId: string }

/**
 * 選択中のヘッド ID 群を現在の表示順を保ったまま一塊として移動先へ並び替えた配列を返す。
 * 移動対象が空・ターゲットが無効・結果が元配列と同一の場合は null（no-op）を返す。
 */
export function buildReorderedHeadIds(
  orderedHeadIds: readonly string[],
  selectedIds: ReadonlySet<string>,
  target: CardMoveTarget,
): string[] | null {
  if (orderedHeadIds.length <= 1 || selectedIds.size === 0) return null

  const moving: string[] = []
  const remaining: string[] = []
  for (const id of orderedHeadIds) {
    if (selectedIds.has(id)) {
      moving.push(id)
    } else {
      remaining.push(id)
    }
  }
  if (moving.length === 0 || remaining.length === 0) return null

  let next: string[]
  if (target.type === 'top') {
    next = [...moving, ...remaining]
  } else if (target.type === 'bottom') {
    next = [...remaining, ...moving]
  } else {
    if (selectedIds.has(target.targetId)) return null
    const insertIdx = remaining.indexOf(target.targetId)
    if (insertIdx < 0) return null
    next = [
      ...remaining.slice(0, insertIdx),
      ...moving,
      ...remaining.slice(insertIdx),
    ]
  }

  for (let i = 0; i < orderedHeadIds.length; i += 1) {
    if (next[i] !== orderedHeadIds[i]) return next
  }
  return null
}

/**
 * 付箋の並び替え操作からリポジトリ更新用の sort_order 配列を生成する。
 */
export function buildNoteOrderUpdates(
  orderedHeadIds: string[],
): Array<{ id: string; sort_order: number }> {
  return orderedHeadIds.map((id, index) => ({ id, sort_order: index }))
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
