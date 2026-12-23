import type {
  Deck,
  DeckConditions,
  MediaFilter,
  Note,
  NoteColor,
  Tag,
  TagFacet,
} from '../types'
import { collectLinkedNoteIds } from './chain'

export type { MediaFilter } from '../types'

/** 付箋フィルタリングの条件 */
export interface FilterNotesOptions {
  /** 選択中のタグID一覧（AND条件） */
  selectedTagIds: string[]
  /** 除外中のタグID一覧（NOT条件：いずれかを保持する付箋を除外） */
  excludedTagIds?: string[]
  /** タグなし付箋のみを抽出する特殊フィルタ */
  untaggedOnly: boolean
  /** タグなし付箋を除外するフィルタ */
  excludeUntagged?: boolean
  /** ピン留め付箋のみを抽出するフィルタ */
  pinnedOnly?: boolean
  /** ピン留め付箋を除外するフィルタ */
  excludePinned?: boolean
  /** 連結カードのみを抽出するフィルタ */
  chainedOnly?: boolean
  /** 連結カードを除外するフィルタ */
  excludeChained?: boolean
  /** 検索キーワード（部分一致、先頭 '-' 時は単一フレーズ除外検索） */
  searchQuery: string
  /** 添付画像の有無フィルタ */
  mediaFilter?: MediaFilter | null
  /** 除外する添付画像の有無フィルタ */
  excludedMediaFilter?: MediaFilter | null
  /** 付箋カラーフィルタ（複数選択時は OR 条件） */
  selectedColors?: NoteColor[]
  /** 除外する付箋カラー（いずれかに一致する付箋を除外） */
  excludedColors?: NoteColor[]
  /** 条件に含めるデッキID一覧（AND条件） */
  includedDeckIds?: string[]
  /** 条件から除外するデッキID一覧（NOT条件） */
  excludedDeckIds?: string[]
  /** デッキ条件評価時に参照するデッキ一覧 */
  decks?: Deck[]
}

interface NormalizedConditions {
  selectedTagIds: string[]
  excludedTagIds: string[]
  includedTagNames: string[]
  excludedTagNames: string[]
  untaggedOnly: boolean
  excludeUntagged: boolean
  pinnedOnly: boolean
  excludePinned: boolean
  chainedOnly: boolean
  excludeChained: boolean
  searchQuery: string
  mediaFilter: MediaFilter | null
  excludedMediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  includedDeckIds: string[]
  excludedDeckIds: string[]
}

function normalizeTagName(name: string): string {
  return name.trim().toLowerCase()
}

function matchesConditions(
  note: Note,
  cond: NormalizedConditions,
  deckMap: Map<string, Deck>,
  visitedDeckIds: Set<string>,
  linkedNoteIds: ReadonlySet<string>,
): boolean {
  const normalizedQuery = cond.searchQuery.trim().toLowerCase()
  const noteTagIds = new Set(note.tags.map((t) => t.id))
  const noteTagNames = new Set(note.tags.map((t) => normalizeTagName(t.name)))

  // 未分類除外フィルタが有効な場合はタグが0件の付箋を除外
  if (cond.excludeUntagged && note.tags.length === 0) {
    return false
  }

  // 未分類フィルタが有効な場合はタグが0件の付箋のみ対象
  if (cond.untaggedOnly) {
    if (note.tags.length > 0) return false
  } else {
    if (
      cond.selectedTagIds.length > 0 &&
      !cond.selectedTagIds.every((id) => noteTagIds.has(id))
    ) {
      return false
    }
    if (
      cond.includedTagNames.length > 0 &&
      !cond.includedTagNames.every((name) =>
        noteTagNames.has(normalizeTagName(name)),
      )
    ) {
      return false
    }
  }

  // 除外タグ（NOT条件：ID指定・名前指定の双方を確認）
  if (cond.excludedTagIds.length > 0) {
    const excludedIdSet = new Set(cond.excludedTagIds)
    if (note.tags.some((t) => excludedIdSet.has(t.id))) {
      return false
    }
  }
  if (cond.excludedTagNames.length > 0) {
    const excludedNameSet = new Set(cond.excludedTagNames.map(normalizeTagName))
    if (note.tags.some((t) => excludedNameSet.has(normalizeTagName(t.name)))) {
      return false
    }
  }

  // 添付画像の有無フィルタ（含む／除外）
  if (cond.mediaFilter === 'with_image' && !note.image_id) {
    return false
  }
  if (cond.mediaFilter === 'without_image' && note.image_id) {
    return false
  }
  if (cond.excludedMediaFilter === 'with_image' && Boolean(note.image_id)) {
    return false
  }
  if (cond.excludedMediaFilter === 'without_image' && !note.image_id) {
    return false
  }

  // ピン留めフィルタ（含む／除外）
  if (cond.pinnedOnly && !note.is_pinned) {
    return false
  }
  if (cond.excludePinned && note.is_pinned) {
    return false
  }

  // 連結カードフィルタ（含む／除外）
  if (cond.chainedOnly && !linkedNoteIds.has(note.id)) {
    return false
  }
  if (cond.excludeChained && linkedNoteIds.has(note.id)) {
    return false
  }

  // 付箋カラーフィルタ（OR含む / NOT除外）
  const noteColor: NoteColor = note.color ?? 'default'
  if (
    cond.selectedColors.length > 0 &&
    !cond.selectedColors.includes(noteColor)
  ) {
    return false
  }
  if (
    cond.excludedColors.length > 0 &&
    cond.excludedColors.includes(noteColor)
  ) {
    return false
  }

  // 検索クエリによる部分一致 / '-' プレフィクス単一フレーズ除外フィルタ
  if (normalizedQuery.length > 0) {
    const lowerContent = note.content.toLowerCase()
    if (normalizedQuery.startsWith('-')) {
      const excludeTerm = normalizedQuery.slice(1).trim()
      if (excludeTerm.length > 0 && lowerContent.includes(excludeTerm)) {
        return false
      }
    } else if (!lowerContent.includes(normalizedQuery)) {
      return false
    }
  }

  // デッキ条件（含む：AND / 除外：NOT）
  for (const deckId of cond.includedDeckIds) {
    if (
      !matchesDeckById(note, deckId, deckMap, visitedDeckIds, linkedNoteIds)
    ) {
      return false
    }
  }
  for (const deckId of cond.excludedDeckIds) {
    if (matchesDeckById(note, deckId, deckMap, visitedDeckIds, linkedNoteIds)) {
      return false
    }
  }

  return true
}

function deckConditionsToNormalized(c: DeckConditions): NormalizedConditions {
  return {
    selectedTagIds: [],
    excludedTagIds: [],
    includedTagNames: c.includedTagNames ?? [],
    excludedTagNames: c.excludedTagNames ?? [],
    untaggedOnly: c.untaggedOnly,
    excludeUntagged: Boolean(c.excludeUntagged),
    pinnedOnly: Boolean(c.pinnedOnly),
    excludePinned: Boolean(c.excludePinned) && !c.pinnedOnly,
    chainedOnly: Boolean(c.chainedOnly),
    excludeChained: Boolean(c.excludeChained) && !c.chainedOnly,
    searchQuery: c.searchQuery ?? '',
    mediaFilter: c.mediaFilter ?? null,
    excludedMediaFilter: c.excludedMediaFilter ?? null,
    selectedColors: c.selectedColors ?? [],
    excludedColors: c.excludedColors ?? [],
    includedDeckIds: c.includedDeckIds ?? [],
    excludedDeckIds: c.excludedDeckIds ?? [],
  }
}

function matchesDeckById(
  note: Note,
  deckId: string,
  deckMap: Map<string, Deck>,
  visitedDeckIds: Set<string>,
  linkedNoteIds: ReadonlySet<string>,
): boolean {
  // 循環参照を検出した場合は無限再帰せず不一致扱いで安全に打ち切る
  if (visitedDeckIds.has(deckId)) {
    return false
  }
  const deck = deckMap.get(deckId)
  if (!deck) {
    return false
  }
  const nextVisited = new Set(visitedDeckIds)
  nextVisited.add(deckId)
  return matchesConditions(
    note,
    deckConditionsToNormalized(deck.conditions),
    deckMap,
    nextVisited,
    linkedNoteIds,
  )
}

/**
 * 選択中のタグ（AND条件）、除外条件（NOT条件）、未分類・画像・連結フィルタ、色、検索クエリ、デッキ条件で付箋を絞り込む。
 */
export function filterNotes(
  allNotes: Note[],
  options: FilterNotesOptions,
): Note[] {
  const deckMap = new Map<string, Deck>(
    (options.decks ?? []).map((d) => [d.id, d]),
  )
  const linkedNoteIds = collectLinkedNoteIds(allNotes)
  const normalized: NormalizedConditions = {
    selectedTagIds: options.selectedTagIds,
    excludedTagIds: options.excludedTagIds ?? [],
    includedTagNames: [],
    excludedTagNames: [],
    untaggedOnly: options.untaggedOnly,
    excludeUntagged: Boolean(options.excludeUntagged),
    pinnedOnly: Boolean(options.pinnedOnly),
    excludePinned: Boolean(options.excludePinned) && !options.pinnedOnly,
    chainedOnly: Boolean(options.chainedOnly),
    excludeChained: Boolean(options.excludeChained) && !options.chainedOnly,
    searchQuery: options.searchQuery,
    mediaFilter: options.mediaFilter ?? null,
    excludedMediaFilter: options.excludedMediaFilter ?? null,
    selectedColors: options.selectedColors ?? [],
    excludedColors: options.excludedColors ?? [],
    includedDeckIds: options.includedDeckIds ?? [],
    excludedDeckIds: options.excludedDeckIds ?? [],
  }

  return allNotes.filter((note) =>
    matchesConditions(note, normalized, deckMap, new Set(), linkedNoteIds),
  )
}

/**
 * 絞り込み済みの付箋群に対して条件が 1 件以上一致するデッキ ID 集合を返す。
 * 連結条件の評価に使う `linkedNoteIds` は絞り込み後ではなく全付箋から算出する。
 * 件数集計は不要なため、各デッキで最初の一致が見つかった時点で早期打ち切りする。
 */
export function getMatchingDeckIds(
  filteredNotes: readonly Note[],
  allNotes: readonly Note[],
  decks: readonly Deck[],
): Set<string> {
  const matchingIds = new Set<string>()
  if (filteredNotes.length === 0 || decks.length === 0) {
    return matchingIds
  }

  const deckMap = new Map<string, Deck>(decks.map((d) => [d.id, d]))
  const linkedNoteIds = collectLinkedNoteIds([...allNotes])

  for (const deck of decks) {
    const matched = filteredNotes.some((note) =>
      matchesDeckById(note, deck.id, deckMap, new Set(), linkedNoteIds),
    )
    if (matched) {
      matchingIds.add(deck.id)
    }
  }

  return matchingIds
}

/**
 * 絞り込まれた付箋群から、未選択（含む・除外済み双方を除く）の共起タグを集計する。
 * 「出現付箋数降順 → タグ名昇順」で並べる。
 */
export function extractTagFacets(
  filteredNotes: Note[],
  selectedTagIds: string[],
  excludedTagIds: string[] = [],
): TagFacet[] {
  const selectedSet = new Set([...selectedTagIds, ...excludedTagIds])
  const tagMap = new Map<string, Tag>()
  const countMap = new Map<string, number>()

  for (const note of filteredNotes) {
    // 1つの付箋内で同一タグが重複しても1回としてカウントする
    const seenInNote = new Set<string>()
    for (const tag of note.tags) {
      if (selectedSet.has(tag.id) || seenInNote.has(tag.id)) continue
      seenInNote.add(tag.id)
      if (!tagMap.has(tag.id)) {
        tagMap.set(tag.id, tag)
      }
      countMap.set(tag.id, (countMap.get(tag.id) ?? 0) + 1)
    }
  }

  const facets: TagFacet[] = []
  for (const [tagId, count] of countMap.entries()) {
    const tag = tagMap.get(tagId)
    if (tag) {
      facets.push({ tag, count })
    }
  }

  facets.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count
    return a.tag.name.localeCompare(b.tag.name, 'ja')
  })

  return facets
}
