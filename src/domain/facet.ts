import type { Note, NoteColor, Tag, TagConfig, TagFacet } from '../types'

export type MediaFilter = 'with_image' | 'without_image'

/** 付箋フィルタリングの条件 */
export interface FilterNotesOptions {
  /** 選択中のタグID一覧（AND条件） */
  selectedTagIds: string[]
  /** 除外中のタグID一覧（NOT条件：いずれかを保持する付箋を除外） */
  excludedTagIds?: string[]
  /** タグなし付箋のみを抽出する特殊フィルタ */
  untaggedOnly: boolean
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
}

/**
 * 選択中のタグ（AND条件）、除外条件（NOT条件）、未分類フィルタ、画像有無、色、検索クエリで付箋を絞り込む。
 */
export function filterNotes(allNotes: Note[], options: FilterNotesOptions): Note[] {
  const {
    selectedTagIds,
    excludedTagIds = [],
    untaggedOnly,
    searchQuery,
    mediaFilter = null,
    excludedMediaFilter = null,
    selectedColors = [],
    excludedColors = [],
  } = options
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const excludedTagSet = new Set(excludedTagIds)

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

    // 除外タグ（NOT条件）
    if (
      excludedTagSet.size > 0 &&
      note.tags.some((t) => excludedTagSet.has(t.id))
    ) {
      return false
    }

    // 添付画像の有無フィルタ（含む／除外）
    if (mediaFilter === 'with_image' && !note.image_id) {
      return false
    }
    if (mediaFilter === 'without_image' && note.image_id) {
      return false
    }
    if (excludedMediaFilter === 'with_image' && Boolean(note.image_id)) {
      return false
    }
    if (excludedMediaFilter === 'without_image' && !note.image_id) {
      return false
    }

    // 付箋カラーフィルタ（OR含む / NOT除外）
    const noteColor: NoteColor = note.color ?? 'default'
    if (selectedColors.length > 0 && !selectedColors.includes(noteColor)) {
      return false
    }
    if (excludedColors.length > 0 && excludedColors.includes(noteColor)) {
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

    return true
  })
}

/**
 * 絞り込まれた付箋群から、未選択（含む・除外済み双方を除く）の共起タグを集計する。
 * - ピン留め済みタグ（is_pinned: true）を最上部に優先表示し、sort_order 昇順で並べる
 * - 未ピン留めタグは「出現付箋数降順 → タグ名昇順」で並べる
 */
export function extractTagFacets(
  filteredNotes: Note[],
  selectedTagIds: string[],
  tagConfigs: TagConfig[] = [],
  excludedTagIds: string[] = [],
): TagFacet[] {
  const selectedSet = new Set([...selectedTagIds, ...excludedTagIds])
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
