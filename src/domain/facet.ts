import type { Note, NoteColor, Tag, TagConfig, TagFacet } from '../types'

export type MediaFilter = 'with_image' | 'without_image'

/** 付箋フィルタリングの条件 */
export interface FilterNotesOptions {
  /** 選択中のタグID一覧（AND条件） */
  selectedTagIds: string[]
  /** タグなし付箋のみを抽出する特殊フィルタ */
  untaggedOnly: boolean
  /** 検索キーワード（タイトル・本文の部分一致、大文字小文字区別なし） */
  searchQuery: string
  /** 添付画像の有無フィルタ */
  mediaFilter?: MediaFilter | null
  /** 付箋カラーフィルタ（複数選択時は OR 条件） */
  selectedColors?: NoteColor[]
}

/**
 * 選択中のタグ（AND条件）、未分類フィルタ、画像有無、色（OR条件）、検索クエリで付箋を絞り込む。
 */
export function filterNotes(allNotes: Note[], options: FilterNotesOptions): Note[] {
  const {
    selectedTagIds,
    untaggedOnly,
    searchQuery,
    mediaFilter = null,
    selectedColors = [],
  } = options
  const normalizedQuery = searchQuery.trim().toLowerCase()

  return allNotes.filter((note) => {
    // 未分類フィルタが有効な場合はタグが0件の付箋のみ対象
    if (untaggedOnly) {
      if (note.tags.length > 0) return false
    } else if (selectedTagIds.length > 0) {
      // 選択されたすべてのタグを保持する付箋（AND条件）
      const noteTagIds = new Set(note.tags.map((t) => t.id))
      const hasAllSelected = selectedTagIds.every((id) => noteTagIds.has(id))
      if (!hasAllSelected) return false
    }

    // 添付画像の有無フィルタ
    if (mediaFilter === 'with_image' && !note.image_id) {
      return false
    }
    if (mediaFilter === 'without_image' && note.image_id) {
      return false
    }

    // 付箋カラーフィルタ（OR条件）
    if (selectedColors.length > 0) {
      const noteColor: NoteColor = note.color ?? 'default'
      if (!selectedColors.includes(noteColor)) {
        return false
      }
    }

    // 検索クエリによる部分一致フィルタ
    if (normalizedQuery.length > 0) {
      const contentMatch = note.content.toLowerCase().includes(normalizedQuery)
      if (!contentMatch) return false
    }

    return true
  })
}

/**
 * 絞り込まれた付箋群から、未選択の共起タグを集計する。
 * - ピン留め済みタグ（is_pinned: true）を最上部に優先表示し、sort_order 昇順で並べる
 * - 未ピン留めタグは「出現付箋数降順 → タグ名昇順」で並べる
 */
export function extractTagFacets(
  filteredNotes: Note[],
  selectedTagIds: string[],
  tagConfigs: TagConfig[] = [],
): TagFacet[] {
  const selectedSet = new Set(selectedTagIds)
  const tagMap = new Map<string, Tag>()
  const countMap = new Map<string, number>()
  const configMap = new Map<string, TagConfig>()

  for (const cfg of tagConfigs) {
    if (cfg.is_pinned) {
      configMap.set(cfg.name.trim().toLowerCase(), cfg)
    }
  }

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
      const cfg = configMap.get(tag.name.trim().toLowerCase())
      facets.push({
        tag,
        count,
        isPinned: Boolean(cfg?.is_pinned),
        sortOrder: cfg?.sort_order,
      })
    }
  }

  facets.sort((a, b) => {
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1
    }
    if (a.isPinned && b.isPinned) {
      const orderA = a.sortOrder ?? Number.MAX_SAFE_INTEGER
      const orderB = b.sortOrder ?? Number.MAX_SAFE_INTEGER
      if (orderA !== orderB) return orderA - orderB
    }
    if (b.count !== a.count) return b.count - a.count
    return a.tag.name.localeCompare(b.tag.name, 'ja')
  })

  return facets
}
