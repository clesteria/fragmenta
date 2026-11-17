import type { Note, NoteChain } from '../types'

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

/**
 * 表示対象の付箋集合から、next_note_id に基づく連結チェーン（NoteChain[]）を構築する。
 * - 表示対象内で他から next_note_id として参照されていない付箋をヘッド（先頭）とみなす
 * - 循環参照検知用の訪問済み Set により無限ループを防止する
 * - 結果のチェーン配列は「ピン留め優先 → チェーン内最新 updated_at 降順」でソートする
 */
export function buildNoteChains(notes: Note[]): NoteChain[] {
  const noteMap = new Map<string, Note>(notes.map((n) => [n.id, n]))

  // 表示対象内で誰かの next_note_id として参照されているIDを収集
  const referencedIds = new Set<string>()
  for (const note of notes) {
    if (note.next_note_id && noteMap.has(note.next_note_id)) {
      referencedIds.add(note.next_note_id)
    }
  }

  const globalVisited = new Set<string>()
  const chains: NoteChain[] = []

  const collectChainFromHead = (head: Note) => {
    const chain: NoteChain = []
    const localVisited = new Set<string>()
    let current: Note | undefined = head

    while (current && !localVisited.has(current.id) && !globalVisited.has(current.id)) {
      localVisited.add(current.id)
      globalVisited.add(current.id)
      chain.push(current)

      if (current.next_note_id) {
        current = noteMap.get(current.next_note_id)
      } else {
        current = undefined
      }
    }

    if (chain.length > 0) {
      chains.push(chain)
    }
  }

  // 1. 通常のヘッド（非参照ノード）からチェーンを構築
  for (const note of notes) {
    if (!referencedIds.has(note.id) && !globalVisited.has(note.id)) {
      collectChainFromHead(note)
    }
  }

  // 2. 万が一表示対象内に閉路（全ノードが相互参照）が存在する場合のフォールバック
  for (const note of notes) {
    if (!globalVisited.has(note.id)) {
      collectChainFromHead(note)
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
 * 付箋 targetNoteId の next_note_id を選択する際、循環参照を防ぐために
 * 選択肢から除外すべき付箋ID集合を返す。
 * - targetNoteId 自身
 * - targetNoteId から next_note_id を逆向き（上流）に辿って到達可能なすべての先祖付箋
 */
export function getExcludedNextNoteIds(
  targetNoteId: string,
  allNotes: Pick<Note, 'id' | 'next_note_id'>[],
): Set<string> {
  const excluded = new Set<string>([targetNoteId])

  // next_note_id -> それを参照している親付箋ID配列 の逆引きマップを構築
  const parentsMap = new Map<string, string[]>()
  for (const note of allNotes) {
    if (!note.next_note_id) continue
    const list = parentsMap.get(note.next_note_id)
    if (list) {
      list.push(note.id)
    } else {
      parentsMap.set(note.next_note_id, [note.id])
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
 * sourceNoteId の next_note_id を candidateNextId に設定したとき、
 * 循環参照が発生するかどうかを判定する。
 */
export function wouldCreateCycle(
  sourceNoteId: string,
  candidateNextId: string | null,
  allNotes: Pick<Note, 'id' | 'next_note_id'>[],
): boolean {
  if (!candidateNextId) return false
  return getExcludedNextNoteIds(sourceNoteId, allNotes).has(candidateNextId)
}
