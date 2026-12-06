import type { Note } from '../../types'

export type FocusCursorKind = 'prev' | 'center' | 'next'

export interface FocusCursorEntry {
  key: string
  kind: FocusCursorKind
  note: Note
}

export interface MoveFocusCursorInput {
  currentIndex: number
  isVisible: boolean
  totalCount: number
  centerIndex: number
  direction: 'up' | 'down'
}

export interface MoveFocusCursorResult {
  nextIndex: number
  isVisible: boolean
}

export type FocusModalKeyCommand =
  | { type: 'moveCursor'; direction: 'up' | 'down' }
  | { type: 'confirmLinked' }
  | { type: 'edit' }
  | { type: 'share' }
  | { type: 'fabAction'; index: number }

export interface DispatchFocusModalKeyInput {
  key: string
  isComposing?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  isEditableTarget?: boolean
  isInteractiveTarget?: boolean
  isRelatedOpen: boolean
  isLinkedCursorActive: boolean
  isReadOnly: boolean
}

/**
 * フォーカスビュー内の縦一列カーソル対象（上流 → 中央フォーカス付箋 → 下流）を構築する。
 */
export function buildFocusCursorEntries(
  prevNotes: readonly Note[],
  centerNote: Note,
  nextNotes: readonly Note[],
): FocusCursorEntry[] {
  return [
    ...prevNotes.map((note, idx) => ({
      key: `prev-${idx}-${note.id}`,
      kind: 'prev' as const,
      note,
    })),
    {
      key: `center-${centerNote.id}`,
      kind: 'center' as const,
      note: centerNote,
    },
    ...nextNotes.map((note, idx) => ({
      key: `next-${idx}-${note.id}`,
      kind: 'next' as const,
      note,
    })),
  ]
}

/**
 * フォーカスビュー内の上下カーソル移動後のインデックスと表示状態を算出する。
 * 非表示状態からの初回移動時は中央フォーカス付箋を開始点として表示を開始する。
 */
export function moveFocusCursorIndex({
  currentIndex,
  isVisible,
  totalCount,
  centerIndex,
  direction,
}: MoveFocusCursorInput): MoveFocusCursorResult {
  if (totalCount <= 0) {
    return { nextIndex: 0, isVisible: false }
  }

  const safeCenter = Math.max(0, Math.min(totalCount - 1, centerIndex))
  if (!isVisible) {
    const nextIndex =
      direction === 'up'
        ? Math.max(0, safeCenter - 1)
        : Math.min(totalCount - 1, safeCenter + 1)
    return { nextIndex, isVisible: true }
  }

  const clampedCurrent = Math.max(0, Math.min(totalCount - 1, currentIndex))
  const nextIndex =
    direction === 'up'
      ? Math.max(0, clampedCurrent - 1)
      : Math.min(totalCount - 1, clampedCurrent + 1)

  return { nextIndex, isVisible: true }
}

/**
 * フォーカスビュー内のキー入力に対応するコマンドを判定する。
 * 対象外または抑止条件に該当する場合は null を返す。
 */
export function dispatchFocusModalKey({
  key,
  isComposing = false,
  ctrlKey = false,
  metaKey = false,
  altKey = false,
  isEditableTarget = false,
  isInteractiveTarget = false,
  isRelatedOpen,
  isLinkedCursorActive,
  isReadOnly,
}: DispatchFocusModalKeyInput): FocusModalKeyCommand | null {
  if (isComposing || ctrlKey || metaKey || altKey) return null
  if (isEditableTarget || isRelatedOpen) return null

  if (key === 'ArrowUp') {
    return { type: 'moveCursor', direction: 'up' }
  }
  if (key === 'ArrowDown') {
    return { type: 'moveCursor', direction: 'down' }
  }

  if (key === 'Enter') {
    if (!isLinkedCursorActive || isInteractiveTarget) return null
    return { type: 'confirmLinked' }
  }

  if (isLinkedCursorActive) {
    return null
  }

  if (key === 'e') {
    if (isReadOnly) return null
    return { type: 'edit' }
  }

  if (key === 's') {
    return { type: 'share' }
  }

  if (/^[1-9]$/.test(key)) {
    return { type: 'fabAction', index: Number(key) - 1 }
  }

  return null
}
