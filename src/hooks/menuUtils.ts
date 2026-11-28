export interface Point {
  x: number
  y: number
}

export const LONG_PRESS_DURATION_MS = 450
export const LONG_PRESS_MOVE_THRESHOLD_PX = 8
export const CONTEXT_MENU_VIEWPORT_PADDING_PX = 8

/**
 * 長押し開始位置からのポインタ移動量が閾値を超えているかを判定する。
 */
export function hasExceededMoveThreshold(
  origin: Point,
  current: Point,
  threshold = LONG_PRESS_MOVE_THRESHOLD_PX,
): boolean {
  return Math.hypot(current.x - origin.x, current.y - origin.y) > threshold
}

/**
 * コンテキストメニューの座標をビューポート内に収まるよう上下左右でクランプする。
 */
export function clampMenuPosition(
  x: number,
  y: number,
  menuWidth: number,
  menuHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  padding = CONTEXT_MENU_VIEWPORT_PADDING_PX,
): Point {
  const maxX = viewportWidth - menuWidth - padding
  const maxY = viewportHeight - menuHeight - padding

  return {
    x: Math.max(padding, Math.min(x, maxX)),
    y: Math.max(padding, Math.min(y, maxY)),
  }
}

export interface NoteContextMenuIgnoreInput {
  hasSelection: boolean
  isAnchorTarget: boolean
}

/**
 * 付箋カード上の右クリック時に、ブラウザ標準コンテキストメニューを優先すべきか判定する。
 * テキスト選択中または本文内リンク（a要素）上では標準メニューを優先する。
 */
export function shouldIgnoreNoteContextMenu({
  hasSelection,
  isAnchorTarget,
}: NoteContextMenuIgnoreInput): boolean {
  return hasSelection || isAnchorTarget
}

/**
 * 指定コンテナ内のテキストが現在選択されているかを判定する。
 * ドラッグによるテキスト選択直後の click 誤発火を抑止するために使用する。
 */
export function hasTextSelectionWithin(
  selection: Pick<Selection, 'toString' | 'anchorNode' | 'focusNode'> | null,
  container: Pick<Node, 'contains'> | null,
): boolean {
  if (!selection || !container) return false
  if (selection.toString().length === 0) return false
  return (
    (selection.anchorNode !== null &&
      container.contains(selection.anchorNode)) ||
    (selection.focusNode !== null && container.contains(selection.focusNode))
  )
}
