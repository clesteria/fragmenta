export interface FocusableButtonLike {
  disabled?: boolean
}

/**
 * ConfirmDialog 内の Tab / Shift+Tab 移動先ボタンを解決する。
 * ダイアログ外にフォーカスがある場合も安全な循環先を返す。
 */
export function resolveConfirmDialogTabTarget<T extends FocusableButtonLike>(
  buttons: readonly (T | undefined)[],
  activeElement: unknown,
  shiftKey: boolean,
): T | null {
  const focusable = buttons.filter(
    (btn): btn is T => btn !== undefined && !btn.disabled,
  )
  if (focusable.length === 0) return null

  const currentIndex = focusable.indexOf(activeElement as T)
  if (currentIndex === -1) {
    return shiftKey ? focusable[focusable.length - 1] : focusable[0]
  }

  if (shiftKey) {
    return focusable[(currentIndex - 1 + focusable.length) % focusable.length]
  }
  return focusable[(currentIndex + 1) % focusable.length]
}
