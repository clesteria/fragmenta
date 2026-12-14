export type SuggestionDirection = 'up' | 'down'

export type SuggestionKeyAction =
  | { type: 'ignore' }
  | { type: 'move'; nextIndex: number }
  | { type: 'select'; index: number }
  | { type: 'submitInput' }
  | { type: 'clearHighlight' }

export interface ResolveSuggestionKeyInput {
  key: string
  isComposing?: boolean
  keyCode?: number
  activeIndex: number
  totalCount: number
}

/**
 * 候補リスト内の上下移動後のインデックスを算出する（未選択時は -1）。
 */
export function moveSuggestionIndex(
  currentIndex: number,
  totalCount: number,
  direction: SuggestionDirection,
): number {
  if (totalCount <= 0) return -1

  if (currentIndex < 0 || currentIndex >= totalCount) {
    return direction === 'down' ? 0 : totalCount - 1
  }

  return direction === 'down'
    ? (currentIndex + 1) % totalCount
    : (currentIndex - 1 + totalCount) % totalCount
}

/**
 * 候補入力欄のキー押下に対する操作種別を解決する。
 */
export function resolveSuggestionKeyAction({
  key,
  isComposing = false,
  keyCode,
  activeIndex,
  totalCount,
}: ResolveSuggestionKeyInput): SuggestionKeyAction {
  if (isComposing || keyCode === 229) {
    return { type: 'ignore' }
  }

  if (key === 'Enter') {
    if (totalCount > 0 && activeIndex >= 0 && activeIndex < totalCount) {
      return { type: 'select', index: activeIndex }
    }
    return { type: 'submitInput' }
  }

  if (totalCount <= 0) {
    return { type: 'ignore' }
  }

  if (key === 'ArrowDown') {
    return {
      type: 'move',
      nextIndex: moveSuggestionIndex(activeIndex, totalCount, 'down'),
    }
  }

  if (key === 'ArrowUp') {
    return {
      type: 'move',
      nextIndex: moveSuggestionIndex(activeIndex, totalCount, 'up'),
    }
  }

  if (key === 'Escape' && activeIndex >= 0) {
    return { type: 'clearHighlight' }
  }

  return { type: 'ignore' }
}
