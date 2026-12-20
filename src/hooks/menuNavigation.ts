/**
 * メニュー・プルダウン・通知一覧内でフォーカス可能な操作要素を取得する。
 */
export function getMenuFocusableElements(
  container: HTMLElement | undefined,
): HTMLElement[] {
  if (!container) return []
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'button:not(:disabled), [role="menuitem"]:not([aria-disabled="true"]), [role="menuitemradio"]:not([aria-disabled="true"]), [role="switch"]:not([aria-disabled="true"]), [role="option"]:not([aria-disabled="true"])',
    ),
  ).filter((el) => el.offsetParent !== null)
}

/**
 * メニュー・プルダウンを開いた際に選択中項目または先頭項目へフォーカスを移す。
 */
export function focusInitialMenuItem(container: HTMLElement | undefined): void {
  const items = getMenuFocusableElements(container)
  if (items.length === 0) return
  const selected = items.find(
    (el) =>
      el.getAttribute('aria-checked') === 'true' ||
      el.getAttribute('aria-selected') === 'true',
  )
  ;(selected ?? items[0]).focus()
}

/**
 * メニュー・プルダウン内の ArrowUp / ArrowDown キーで項目間を循環移動する。
 * 移動を実行した場合は true を返す。
 */
export function handleMenuArrowNavigation(
  e: KeyboardEvent,
  container: HTMLElement | undefined,
): boolean {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return false
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false

  const items = getMenuFocusableElements(container)
  if (items.length === 0) return false

  const active = document.activeElement as HTMLElement | null
  const currentIndex = active ? items.indexOf(active) : -1
  let nextIndex: number
  if (currentIndex === -1) {
    nextIndex = e.key === 'ArrowDown' ? 0 : items.length - 1
  } else if (e.key === 'ArrowDown') {
    nextIndex = (currentIndex + 1) % items.length
  } else {
    nextIndex = (currentIndex - 1 + items.length) % items.length
  }

  e.preventDefault()
  items[nextIndex].focus()
  return true
}

export const DOUBLE_KEY_TIMEOUT_MS = 500

export interface DoubleKeySequenceController {
  /**
   * 待機キー押下を処理する。
   * - 1 回目（待機開始）: `'pending'`
   * - 2 回目（シーケンス成立）: `'triggered'`
   * - 待機対象外: `'idle'`
   */
  handleTargetKey: () => 'pending' | 'triggered' | 'idle'
  /** 待機状態を破棄し、タイマーを解放する */
  reset: () => void
  /** 現在待機中かを返す */
  isPending: () => boolean
}

/**
 * `y, y` のような同一キー 2 回押しシーケンスをタイムアウト付きで管理する。
 * コンポーネント・フック側では `onCleanup(controller.reset)` を呼ぶこと。
 */
export function createDoubleKeySequence(
  timeoutMs = DOUBLE_KEY_TIMEOUT_MS,
): DoubleKeySequenceController {
  let pending = false
  let timerId: ReturnType<typeof setTimeout> | null = null

  const clearTimer = () => {
    if (timerId !== null) {
      clearTimeout(timerId)
      timerId = null
    }
  }

  const reset = () => {
    pending = false
    clearTimer()
  }

  const handleTargetKey = (): 'pending' | 'triggered' | 'idle' => {
    if (pending) {
      reset()
      return 'triggered'
    }
    pending = true
    clearTimer()
    timerId = setTimeout(() => {
      pending = false
      timerId = null
    }, timeoutMs)
    return 'pending'
  }

  return {
    handleTargetKey,
    reset,
    isPending: () => pending,
  }
}
