import type { Note } from '../../types'

export type FocusCursorKind = 'prev' | 'center' | 'next'

export interface FocusCursorEntry {
  key: string
  kind: FocusCursorKind
  note: Note
}

export type FocusCursorDirection = 'up' | 'down' | 'left' | 'right'

export interface MoveFocusCursorInput {
  currentIndex: number
  isVisible: boolean
  totalCount: number
  centerIndex: number
  direction: 'up' | 'down'
}

export interface MoveThreeColumnFocusCursorInput {
  currentIndex: number
  isVisible: boolean
  prevCount: number
  nextCount: number
  direction: FocusCursorDirection
}

export interface MoveFocusCursorResult {
  nextIndex: number
  isVisible: boolean
}

export type FocusModalKeyCommand =
  | { type: 'moveCursor'; direction: FocusCursorDirection }
  | { type: 'confirmLinked' }
  | { type: 'edit' }
  | { type: 'share' }
  | { type: 'createLinked' }
  | { type: 'copyBody' }
  | { type: 'openRelated' }

export type RelatedCardsKeyCommand =
  | { type: 'moveCursor'; direction: FocusCursorDirection }
  | { type: 'confirm' }

export interface DispatchRelatedCardsKeyInput {
  key: string
  isComposing?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  isEditableTarget?: boolean
  isInteractiveTarget?: boolean
}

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
  isThreeColumn?: boolean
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
 * PC 3 カラム（prev ↔ center ↔ next）時のカーソル移動後のインデックスと表示状態を算出する。
 * 左右移動では対象カラムの先頭へ移動し、0 件側のカラムへは移動しない。
 * 上下移動では現在カラム内のみを移動する。
 */
export function moveThreeColumnFocusCursorIndex({
  currentIndex,
  isVisible,
  prevCount,
  nextCount,
  direction,
}: MoveThreeColumnFocusCursorInput): MoveFocusCursorResult {
  const safePrev = Math.max(0, prevCount)
  const safeNext = Math.max(0, nextCount)
  const centerIndex = safePrev
  const totalCount = safePrev + 1 + safeNext
  const clampedCurrent = isVisible
    ? Math.max(0, Math.min(totalCount - 1, currentIndex))
    : centerIndex

  const currentColumn: FocusCursorKind =
    clampedCurrent < centerIndex
      ? 'prev'
      : clampedCurrent === centerIndex
        ? 'center'
        : 'next'

  if (direction === 'left') {
    if (currentColumn === 'next') {
      return { nextIndex: centerIndex, isVisible: true }
    }
    if (currentColumn === 'center') {
      if (safePrev === 0) {
        return { nextIndex: clampedCurrent, isVisible }
      }
      return { nextIndex: 0, isVisible: true }
    }
    return { nextIndex: clampedCurrent, isVisible: true }
  }

  if (direction === 'right') {
    if (currentColumn === 'prev') {
      return { nextIndex: centerIndex, isVisible: true }
    }
    if (currentColumn === 'center') {
      if (safeNext === 0) {
        return { nextIndex: clampedCurrent, isVisible }
      }
      return { nextIndex: centerIndex + 1, isVisible: true }
    }
    return { nextIndex: clampedCurrent, isVisible: true }
  }

  if (!isVisible) {
    return { nextIndex: centerIndex, isVisible: true }
  }

  if (currentColumn === 'prev') {
    const nextIndex =
      direction === 'up'
        ? Math.max(0, clampedCurrent - 1)
        : Math.min(safePrev - 1, clampedCurrent + 1)
    return { nextIndex, isVisible: true }
  }

  if (currentColumn === 'next') {
    const minNext = centerIndex + 1
    const maxNext = totalCount - 1
    const nextIndex =
      direction === 'up'
        ? Math.max(minNext, clampedCurrent - 1)
        : Math.min(maxNext, clampedCurrent + 1)
    return { nextIndex, isVisible: true }
  }

  return { nextIndex: centerIndex, isVisible: true }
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
  isThreeColumn = false,
}: DispatchFocusModalKeyInput): FocusModalKeyCommand | null {
  if (isComposing || ctrlKey || metaKey || altKey) return null
  if (isEditableTarget || isRelatedOpen) return null

  if (key === 'ArrowUp') {
    return { type: 'moveCursor', direction: 'up' }
  }
  if (key === 'ArrowDown') {
    return { type: 'moveCursor', direction: 'down' }
  }
  if (isThreeColumn && key === 'ArrowLeft') {
    return { type: 'moveCursor', direction: 'left' }
  }
  if (isThreeColumn && key === 'ArrowRight') {
    return { type: 'moveCursor', direction: 'right' }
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

  if (key === 'c') {
    if (isReadOnly) return null
    return { type: 'createLinked' }
  }

  if (key === 'y') {
    return { type: 'copyBody' }
  }

  if (key === 'r') {
    return { type: 'openRelated' }
  }

  return null
}

/**
 * Related Cards のメイソンリー列配列（1列または2列）上でカーソル位置を移動し、次のカード ID を返す。
 * 未選択状態または現在 ID が一覧に存在しない場合は、先頭要素の ID を返す。
 */
export function moveRelatedCursorId(
  columns: readonly (readonly string[])[],
  currentId: string | null,
  direction: FocusCursorDirection,
): string | null {
  const firstNonEmpty = columns.find((col) => col.length > 0)
  if (!firstNonEmpty) return null

  if (currentId === null) {
    return firstNonEmpty[0]
  }

  let colIndex = -1
  let rowIndex = -1
  for (let c = 0; c < columns.length; c += 1) {
    const r = columns[c].indexOf(currentId)
    if (r !== -1) {
      colIndex = c
      rowIndex = r
      break
    }
  }

  if (colIndex === -1 || rowIndex === -1) {
    return firstNonEmpty[0]
  }

  const currentCol = columns[colIndex]
  if (direction === 'up') {
    return currentCol[Math.max(0, rowIndex - 1)]
  }
  if (direction === 'down') {
    return currentCol[Math.min(currentCol.length - 1, rowIndex + 1)]
  }

  if (columns.length <= 1) {
    return currentId
  }

  const targetColIndex =
    direction === 'left' ? colIndex - 1 : colIndex + 1
  if (targetColIndex < 0 || targetColIndex >= columns.length) {
    return currentId
  }
  const targetCol = columns[targetColIndex]
  if (targetCol.length === 0) {
    return currentId
  }
  return targetCol[Math.min(rowIndex, targetCol.length - 1)]
}

/**
 * Related Cards ドロワー内のキー入力に対応するコマンドを判定する。
 */
export function dispatchRelatedCardsKey({
  key,
  isComposing = false,
  ctrlKey = false,
  metaKey = false,
  altKey = false,
  isEditableTarget = false,
  isInteractiveTarget = false,
}: DispatchRelatedCardsKeyInput): RelatedCardsKeyCommand | null {
  if (isComposing || ctrlKey || metaKey || altKey) return null
  if (isEditableTarget) return null

  if (key === 'ArrowUp') {
    return { type: 'moveCursor', direction: 'up' }
  }
  if (key === 'ArrowDown') {
    return { type: 'moveCursor', direction: 'down' }
  }
  if (key === 'ArrowLeft') {
    return { type: 'moveCursor', direction: 'left' }
  }
  if (key === 'ArrowRight') {
    return { type: 'moveCursor', direction: 'right' }
  }

  if (key === 'Enter') {
    if (isInteractiveTarget) return null
    return { type: 'confirm' }
  }

  return null
}
