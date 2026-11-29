import type { Note, NoteChain, NoteSortBy } from '../types'

/**
 * ID 配列から空文字と重複を順序を保ったまま除去する。
 */
export function deduplicateIds(ids: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const id of ids) {
    if (id && !seen.has(id)) {
      seen.add(id)
      result.push(id)
    }
  }
  return result
}

/**
 * チェーン内の最新更新日時（UNIXミリ秒）を取得する。
 */
function getChainLatestUpdatedAt(chain: NoteChain): number {
  let latest = 0
  for (const note of chain) {
    const time = Date.parse(note.updated_at)
    if (!Number.isNaN(time) && time > latest) {
      latest = time
    }
  }
  return latest
}

function getHeadCreatedAt(chain: NoteChain): number {
  const head = chain[0]
  if (!head) return 0
  const time = Date.parse(head.created_at)
  return Number.isNaN(time) ? 0 : time
}

/**
 * 連結群配列を指定のソート基準で並び替えて返す。
 */
export function sortChainsBy(
  chains: NoteChain[],
  sortBy: NoteSortBy,
  isPinnedGroup: boolean,
): NoteChain[] {
  return [...chains].sort((a, b) => {
    if (sortBy === 'created_at_desc') {
      const diff = getHeadCreatedAt(b) - getHeadCreatedAt(a)
      if (diff !== 0) return diff
      return getChainLatestUpdatedAt(b) - getChainLatestUpdatedAt(a)
    }

    if (sortBy === 'created_at_asc') {
      const diff = getHeadCreatedAt(a) - getHeadCreatedAt(b)
      if (diff !== 0) return diff
      return getChainLatestUpdatedAt(a) - getChainLatestUpdatedAt(b)
    }

    if (sortBy === 'updated_at_asc') {
      return getChainLatestUpdatedAt(a) - getChainLatestUpdatedAt(b)
    }

    if (sortBy === 'custom') {
      const headA = a[0]
      const headB = b[0]
      const orderA = isPinnedGroup
        ? (headA?.pinned_sort_order ?? Number.MAX_SAFE_INTEGER)
        : (headA?.sort_order ?? Number.MAX_SAFE_INTEGER)
      const orderB = isPinnedGroup
        ? (headB?.pinned_sort_order ?? Number.MAX_SAFE_INTEGER)
        : (headB?.sort_order ?? Number.MAX_SAFE_INTEGER)
      if (orderA !== orderB) return orderA - orderB
      return getChainLatestUpdatedAt(b) - getChainLatestUpdatedAt(a)
    }

    return getChainLatestUpdatedAt(b) - getChainLatestUpdatedAt(a)
  })
}

/**
 * 表示対象の付箋集合から、next_note_ids（DAG）に基づく連結群（NoteChain[]）を構築する。
 * - 表示対象内で他から next_note_ids として参照されていない付箋をヘッド（先頭）とみなす
 * - 各ヘッドから BFS で到達可能な子孫付箋を収集し、[head, ...descendants] を返す
 * - 訪問済み Set により循環参照による無限ループを防止する
 * - 結果の配列は「ピン留め優先 → 連結群内の最新 updated_at 降順」でソートする
 */
export function buildNoteChains(notes: Note[]): NoteChain[] {
  const noteMap = new Map<string, Note>(notes.map((n) => [n.id, n]))

  // 表示対象内で誰かの next_note_ids として参照されているIDを収集
  const referencedIds = new Set<string>()
  for (const note of notes) {
    for (const nextId of note.next_note_ids) {
      if (noteMap.has(nextId)) {
        referencedIds.add(nextId)
      }
    }
  }

  const chains: NoteChain[] = []
  const placedAsHeadOrDescendant = new Set<string>()

  const collectDagFromHead = (head: Note) => {
    const chain: NoteChain = []
    const visited = new Set<string>()
    const queue: Note[] = [head]

    while (queue.length > 0) {
      const current = queue.shift()!
      if (visited.has(current.id)) continue
      visited.add(current.id)
      placedAsHeadOrDescendant.add(current.id)
      chain.push(current)

      for (const nextId of current.next_note_ids) {
        const nextNote = noteMap.get(nextId)
        if (nextNote && !visited.has(nextNote.id)) {
          queue.push(nextNote)
        }
      }
    }

    if (chain.length > 0) {
      chains.push(chain)
    }
  }

  // 1. 通常のヘッド（表示対象内で非参照のノード）から連結群を構築
  for (const note of notes) {
    if (!referencedIds.has(note.id)) {
      collectDagFromHead(note)
    }
  }

  // 2. 万が一表示対象内に閉路のみが残った場合のフォールバック
  for (const note of notes) {
    if (!placedAsHeadOrDescendant.has(note.id)) {
      collectDagFromHead(note)
    }
  }

  // ピン留め優先、次いで更新日時降順でソート
  chains.sort((a, b) => {
    const aPinned = a.some((n) => n.is_pinned)
    const bPinned = b.some((n) => n.is_pinned)
    if (aPinned !== bPinned) return aPinned ? -1 : 1
    return getChainLatestUpdatedAt(b) - getChainLatestUpdatedAt(a)
  })

  return chains
}

/**
 * 表示対象の付箋集合から連結群を構築（bundleChains=false 時は各付箋を個別展開）し、
 * ピン留めグループと通常グループへ分割した上でそれぞれ独立したソート基準で並べて返す。
 */
export function splitAndSortNoteChains(
  notes: Note[],
  options: {
    pinnedSortBy?: NoteSortBy
    normalSortBy?: NoteSortBy
    bundleChains?: boolean
  } = {},
): { pinnedChains: NoteChain[]; normalChains: NoteChain[] } {
  const {
    pinnedSortBy = 'updated_at_desc',
    normalSortBy = 'updated_at_desc',
    bundleChains = true,
  } = options
  const allChains: NoteChain[] = bundleChains
    ? buildNoteChains(notes)
    : notes.map((note) => [note])

  const pinnedRaw: NoteChain[] = []
  const normalRaw: NoteChain[] = []

  for (const chain of allChains) {
    if (chain.some((n) => n.is_pinned)) {
      pinnedRaw.push(chain)
    } else {
      normalRaw.push(chain)
    }
  }

  return {
    pinnedChains: sortChainsBy(pinnedRaw, pinnedSortBy, true),
    normalChains: sortChainsBy(normalRaw, normalSortBy, false),
  }
}

/**
 * 付箋集合の中で有効な連結関係（親または後続）を持つ付箋 ID 集合を返す。
 */
export function collectLinkedNoteIds(
  notes: Pick<Note, 'id' | 'next_note_ids'>[],
): Set<string> {
  const existingIds = new Set(notes.map((n) => n.id))
  const linked = new Set<string>()
  for (const note of notes) {
    for (const nextId of note.next_note_ids) {
      if (nextId !== note.id && existingIds.has(nextId)) {
        linked.add(note.id)
        linked.add(nextId)
      }
    }
  }
  return linked
}

/**
 * 新規付箋作成時に先頭へ配置するための sort_order / pinned_sort_order を自動採番する。
 */
export function getNextMinSortOrder(
  notes: Array<{ sort_order?: number; pinned_sort_order?: number }>,
  field: 'sort_order' | 'pinned_sort_order' = 'sort_order',
): number {
  let min: number | null = null
  for (const note of notes) {
    const val = note[field]
    if (typeof val === 'number' && Number.isFinite(val)) {
      if (min === null || val < min) {
        min = val
      }
    }
  }
  return min === null ? 0 : min - 1
}

/**
 * 付箋 targetNoteId の next_note_ids を選択する際、循環参照を防ぐために
 * 選択肢から除外すべき付箋ID集合を返す。
 * - targetNoteId 自身
 * - targetNoteId から next_note_ids を逆向き（上流）に辿って到達可能なすべての先祖付箋
 */
export function getExcludedNextNoteIds(
  targetNoteId: string,
  allNotes: Pick<Note, 'id' | 'next_note_ids'>[],
): Set<string> {
  const excluded = new Set<string>([targetNoteId])

  // nextId -> それを参照している親付箋ID配列 の逆引きマップを構築
  const parentsMap = new Map<string, string[]>()
  for (const note of allNotes) {
    for (const nextId of note.next_note_ids) {
      const list = parentsMap.get(nextId)
      if (list) {
        list.push(note.id)
      } else {
        parentsMap.set(nextId, [note.id])
      }
    }
  }

  const queue: string[] = [targetNoteId]
  while (queue.length > 0) {
    const currentId = queue.shift()!
    const parents = parentsMap.get(currentId)
    if (!parents) continue

    for (const parentId of parents) {
      if (!excluded.has(parentId)) {
        excluded.add(parentId)
        queue.push(parentId)
      }
    }
  }

  return excluded
}

/**
 * sourceNoteId の next_note_ids を candidateNextIds に設定したとき、
 * いずれかのリンクで循環参照が発生するかどうかを判定する。
 */
export function wouldCreateCycle(
  sourceNoteId: string,
  candidateNextIds: string[],
  allNotes: Pick<Note, 'id' | 'next_note_ids'>[],
): boolean {
  if (candidateNextIds.length === 0) return false
  const excluded = getExcludedNextNoteIds(sourceNoteId, allNotes)
  return candidateNextIds.some((id) => excluded.has(id))
}

/**
 * 中間付箋 deletedId を削除する際、deletedId を参照していた親付箋の next_note_ids から
 * deletedId を取り除き、deletedId が持っていた next_note_ids を重複なくマージして繋ぎ直す。
 */
export function relinkNotesOnDelete<
  T extends { id: string; next_note_ids: string[]; updated_at: string },
>(notes: T[], deletedId: string, now: string): T[] {
  const target = notes.find((n) => n.id === deletedId)
  if (!target) return notes

  const inheritedIds = target.next_note_ids.filter((id) => id !== deletedId)

  return notes
    .filter((n) => n.id !== deletedId)
    .map((n) => {
      if (!n.next_note_ids.includes(deletedId)) return n
      const merged: string[] = []
      const seen = new Set<string>([n.id])

      for (const id of n.next_note_ids) {
        if (id === deletedId) {
          for (const childId of inheritedIds) {
            if (!seen.has(childId)) {
              seen.add(childId)
              merged.push(childId)
            }
          }
        } else if (!seen.has(id)) {
          seen.add(id)
          merged.push(id)
        }
      }

      return {
        ...n,
        next_note_ids: merged,
        updated_at: now,
      }
    })
}

/**
 * 複数ノートを一括削除する際、削除対象ノートを除外するとともに、
 * 残存するすべてのノートの next_note_ids から削除されたノート ID を除去する。
 */
export function deleteNotesAndCleanLinks<
  T extends { id: string; next_note_ids: string[]; updated_at: string },
>(notes: T[], deletedIds: string[], now: string): T[] {
  const deletedSet = new Set(deletedIds)
  if (deletedSet.size === 0) return notes

  return notes
    .filter((n) => !deletedSet.has(n.id))
    .map((n) => {
      const hasRemoved = n.next_note_ids.some((id) => deletedSet.has(id))
      if (!hasRemoved) return n
      return {
        ...n,
        next_note_ids: n.next_note_ids.filter((id) => !deletedSet.has(id)),
        updated_at: now,
      }
    })
}
