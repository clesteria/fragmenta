import type { Note, NoteColor, Tag, TagConfig } from '../types'

/** ベンチマーク対象のノート件数スケール */
export const BENCHMARK_SCALES = [500, 1000, 2000] as const

export interface BenchmarkDataset {
  notes: Note[]
  tags: Tag[]
  tagConfigs: TagConfig[]
  measuredHeights: Map<string, number>
}

const COLORS: Array<NoteColor | null> = [
  'default',
  'red',
  'amber',
  'green',
  'blue',
  'purple',
  'gray',
  null,
]

const SAMPLE_KEYWORDS = [
  'architecture',
  'design',
  'vitest',
  'performance',
  'masonry',
  'sync',
  'storage',
  'workflow',
]

const BASE_TIMESTAMP_MS = Date.UTC(2026, 0, 1, 0, 0, 0)

/** 決定的な疑似乱数生成器（LCG） */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 0x100000000
  }
}

/**
 * 指定件数の決定的なベンチマーク用データセットを生成する。
 */
export function createBenchmarkDataset(
  noteCount: number,
  seed = 20260401,
): BenchmarkDataset {
  const rand = createSeededRandom(seed + noteCount)

  // タグマスタ（30件）とピン留め設定（先頭5件）を生成
  const tagCount = 30
  const tags: Tag[] = Array.from({ length: tagCount }, (_, i) => ({
    id: `tag-${i + 1}`,
    user_id: 'bench-user',
    name: `topic-${String(i + 1).padStart(2, '0')}`,
  }))

  const tagConfigs: TagConfig[] = tags.slice(0, 5).map((tag, idx) => ({
    name: tag.name,
    is_pinned: true,
    sort_order: idx + 1,
  }))

  const notes: Note[] = []
  const measuredHeights = new Map<string, number>()

  for (let i = 0; i < noteCount; i++) {
    const id = `note-${String(i + 1).padStart(5, '0')}`
    const createdOffsetMs = i * 60_000
    const updatedOffsetMs = createdOffsetMs + Math.floor(rand() * 3_600_000)

    // 約10%はタグなし、それ以外は1〜4個のタグを割り当てる（先頭側タグほど高頻度）
    const assignedTags: Tag[] = []
    if (rand() >= 0.1) {
      const count = 1 + Math.floor(rand() * 4)
      const usedIndexes = new Set<number>()
      for (let t = 0; t < count; t++) {
        // 二乗分布で偏りを作り、共起タグ集計の現実的な偏りを再現
        const idx = Math.floor(Math.pow(rand(), 1.6) * tagCount)
        if (!usedIndexes.has(idx)) {
          usedIndexes.add(idx)
          assignedTags.push(tags[idx])
        }
      }
    }

    // 約30%の確率で後続ノートへ連結（DAG構造を維持するため i < j のみ参照）
    const nextNoteIds: string[] = []
    if (i < noteCount - 1 && rand() < 0.3) {
      const targetOffset =
        1 + Math.floor(rand() * Math.min(5, noteCount - 1 - i))
      nextNoteIds.push(`note-${String(i + 1 + targetOffset).padStart(5, '0')}`)
      if (i < noteCount - 2 && rand() < 0.15) {
        const branchOffset =
          1 + Math.floor(rand() * Math.min(8, noteCount - 1 - i))
        const branchId = `note-${String(i + 1 + branchOffset).padStart(5, '0')}`
        if (!nextNoteIds.includes(branchId)) {
          nextNoteIds.push(branchId)
        }
      }
    }

    const lineCount = 1 + Math.floor(rand() * 4)
    const lines: string[] = []
    for (let l = 0; l < lineCount; l++) {
      const kw = SAMPLE_KEYWORDS[Math.floor(rand() * SAMPLE_KEYWORDS.length)]
      lines.push(`Line ${l + 1} for ${id} covering ${kw} notes and details.`)
    }

    const hasImage = rand() < 0.15
    const isPinned = rand() < 0.06
    const color = COLORS[Math.floor(rand() * COLORS.length)]

    const note: Note = {
      id,
      user_id: 'bench-user',
      next_note_ids: nextNoteIds,
      content: lines.join('\n'),
      color,
      is_pinned: isPinned,
      sort_order: i,
      pinned_sort_order: isPinned ? i : undefined,
      image_id: hasImage ? `img-${i + 1}` : null,
      created_at: new Date(BASE_TIMESTAMP_MS + createdOffsetMs).toISOString(),
      updated_at: new Date(BASE_TIMESTAMP_MS + updatedOffsetMs).toISOString(),
      tags: assignedTags,
    }

    notes.push(note)

    // 約70%のノートに計測済み高さを設定
    if (rand() < 0.7) {
      measuredHeights.set(id, 120 + Math.floor(rand() * 180))
    }
  }

  return {
    notes,
    tags,
    tagConfigs,
    measuredHeights,
  }
}
