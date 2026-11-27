import type { Note, RelatedNote, Tag } from '../types'

/**
 * 対象付箋と共通のタグを持つ2ホップ関連付箋を抽出し、
 * 「共通タグ数降順 → updated_at 降順」でソートして返す。
 */
export function findRelatedNotes(
  targetNote: Note,
  allNotes: Note[],
  limit?: number,
): RelatedNote[] {
  if (targetNote.tags.length === 0) {
    return []
  }

  const targetTagIds = new Set(targetNote.tags.map((t) => t.id))
  const related: RelatedNote[] = []

  for (const candidate of allNotes) {
    if (candidate.id === targetNote.id) continue

    const sharedTags: Tag[] = candidate.tags.filter((t) =>
      targetTagIds.has(t.id),
    )
    if (sharedTags.length > 0) {
      related.push({
        note: candidate,
        sharedTags,
      })
    }
  }

  related.sort((a, b) => {
    if (b.sharedTags.length !== a.sharedTags.length) {
      return b.sharedTags.length - a.sharedTags.length
    }
    return Date.parse(b.note.updated_at) - Date.parse(a.note.updated_at)
  })

  return limit !== undefined && limit >= 0 ? related.slice(0, limit) : related
}
