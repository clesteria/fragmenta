import type { Note, Tag, TagFacet } from '../types'

/** 付箋フィルタリングの条件 */
export interface FilterNotesOptions {
  /** 選択中のタグID一覧（AND条件） */
  selectedTagIds: string[]
  /** タグなし付箋のみを抽出する特殊フィルタ */
  untaggedOnly: boolean
  /** 検索キーワード（タイトル・本文の部分一致、大文字小文字区別なし） */
  searchQuery: string
}

/**
 * 選択中のタグ（AND条件）、未分類フィルタ、検索クエリで付箋を絞り込む。
 */
export function filterNotes(allNotes: Note[], options: FilterNotesOptions): Note[] {
  const { selectedTagIds, untaggedOnly, searchQuery } = options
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

    // 検索クエリによる部分一致フィルタ
    if (normalizedQuery.length > 0) {
      const titleMatch = note.title.toLowerCase().includes(normalizedQuery)
      const contentMatch = note.content.toLowerCase().includes(normalizedQuery)
      if (!titleMatch && !contentMatch) return false
    }

    return true
  })
}

/**
 * 絞り込まれた付箋群から、未選択の共起タグを集計し、
 * 「出現付箋数降順 → タグ名昇順」でソートして返す。
 */
export function extractTagFacets(
  filteredNotes: Note[],
  selectedTagIds: string[],
): TagFacet[] {
  const selectedSet = new Set(selectedTagIds)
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
