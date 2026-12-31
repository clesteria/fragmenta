export interface SelectFieldOption<T extends string = string> {
  value: T
  label: string
  disabled?: boolean
}

export interface SelectTriggerRect {
  top: number
  bottom: number
  left: number
  width: number
}

export interface SelectPopupPosition {
  placement: 'top' | 'bottom'
  top: number
  left: number
  width: number
  maxHeight: number
}

const DEFAULT_POPUP_GAP_PX = 4
const DEFAULT_VIEWPORT_PADDING_PX = 8
const DEFAULT_MIN_POPUP_HEIGHT_PX = 80

/**
 * 指定モード（first / last / selected）に応じて初期ハイライトすべき非 disabled 候補のインデックスを返す。
 * 有効な候補がない場合は -1 を返す。
 */
export function getInitialSelectOptionIndex(
  options: readonly Pick<SelectFieldOption, 'disabled'>[],
  selectedIndex: number,
  mode: 'selected' | 'first' | 'last',
): number {
  const count = options.length
  if (count <= 0) return -1

  if (mode === 'selected' && selectedIndex >= 0 && selectedIndex < count) {
    if (!options[selectedIndex]?.disabled) {
      return selectedIndex
    }
  }

  if (mode === 'last') {
    for (let i = count - 1; i >= 0; i -= 1) {
      if (!options[i]?.disabled) return i
    }
    return -1
  }

  for (let i = 0; i < count; i += 1) {
    if (!options[i]?.disabled) return i
  }
  return -1
}

/**
 * キーボード操作（ArrowDown / ArrowUp / Home / End）に応じた次の非 disabled 候補インデックスを計算する。
 * 対象外のキー、候補が空、または全候補が disabled の場合は null を返す。
 */
export function getNextSelectOptionIndex(
  currentIndex: number,
  options: readonly Pick<SelectFieldOption, 'disabled'>[],
  key: string,
): number | null {
  const optionCount = options.length
  if (optionCount <= 0) return null

  switch (key) {
    case 'ArrowDown': {
      const start =
        currentIndex < 0 || currentIndex >= optionCount - 1
          ? 0
          : currentIndex + 1
      for (let step = 0; step < optionCount; step += 1) {
        const idx = (start + step) % optionCount
        if (!options[idx]?.disabled) return idx
      }
      return null
    }
    case 'ArrowUp': {
      const start =
        currentIndex <= 0 || currentIndex >= optionCount
          ? optionCount - 1
          : currentIndex - 1
      for (let step = 0; step < optionCount; step += 1) {
        const idx = (start - step + optionCount) % optionCount
        if (!options[idx]?.disabled) return idx
      }
      return null
    }
    case 'Home': {
      const idx = getInitialSelectOptionIndex(options, -1, 'first')
      return idx >= 0 ? idx : null
    }
    case 'End': {
      const idx = getInitialSelectOptionIndex(options, -1, 'last')
      return idx >= 0 ? idx : null
    }
    default:
      return null
  }
}

/**
 * トリガー矩形とビューポート寸法から、Portal 描画する候補リストの位置と最大高さを算出する。
 * 下側に収まらないかつ上側の方が広い場合は上側へ反転する。
 */
export function computeSelectPopupPosition(
  triggerRect: SelectTriggerRect,
  popupHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  options?: {
    gap?: number
    padding?: number
    minHeight?: number
  },
): SelectPopupPosition {
  const gap = options?.gap ?? DEFAULT_POPUP_GAP_PX
  const padding = options?.padding ?? DEFAULT_VIEWPORT_PADDING_PX
  const minHeight = options?.minHeight ?? DEFAULT_MIN_POPUP_HEIGHT_PX

  const maxAllowedWidth = Math.max(0, viewportWidth - padding * 2)
  const width = Math.min(Math.max(triggerRect.width, 0), maxAllowedWidth)
  const left = Math.max(
    padding,
    Math.min(triggerRect.left, viewportWidth - width - padding),
  )

  const spaceBelow = Math.max(
    0,
    viewportHeight - triggerRect.bottom - padding - gap,
  )
  const spaceAbove = Math.max(0, triggerRect.top - padding - gap)

  if (spaceBelow >= popupHeight || spaceBelow >= spaceAbove) {
    return {
      placement: 'bottom',
      top: triggerRect.bottom + gap,
      left,
      width,
      maxHeight: Math.max(minHeight, spaceBelow),
    }
  }

  const effectiveHeight = Math.min(popupHeight, spaceAbove)
  return {
    placement: 'top',
    top: Math.max(padding, triggerRect.top - gap - effectiveHeight),
    left,
    width,
    maxHeight: Math.max(minHeight, spaceAbove),
  }
}
