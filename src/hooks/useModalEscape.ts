import { createEffect, type Accessor } from 'solid-js'
import { defaultModalStack } from './modalStack'

let activeListenerCount = 0

/**
 * 最前面モーダルの Escape 処理を実行し、消費した場合は既定動作と伝播を抑止する。
 */
export function handleModalEscapeKeyDown(
  e: Pick<
    KeyboardEvent,
    'key' | 'preventDefault' | 'stopPropagation' | 'stopImmediatePropagation'
  > &
    Partial<Pick<KeyboardEvent, 'isComposing' | 'keyCode'>>,
  stack = defaultModalStack,
): boolean {
  if (e.key !== 'Escape' || e.isComposing === true || e.keyCode === 229) {
    return false
  }
  if (stack.triggerTopEscape()) {
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation()
    return true
  }
  return false
}

function handleGlobalKeyDown(e: KeyboardEvent) {
  handleModalEscapeKeyDown(e)
}

export interface UseModalEscapeOptions {
  onEscape: () => void
  /** false の場合はスタック登録および Escape 反応を無効化する。 */
  enabled?: Accessor<boolean> | boolean
}

/**
 * モーダル／ダイアログをグローバルスタックに登録し、
 * Escape キー押下時に常に最前面のモーダルのみを閉じる。
 */
export function useModalEscape(options: UseModalEscapeOptions): void {
  const modalId = Symbol('modal')

  createEffect(
    () =>
      typeof options.enabled === 'function'
        ? options.enabled()
        : (options.enabled ?? true),
    (enabled) => {
      if (!enabled) return

      defaultModalStack.push(modalId, () => options.onEscape())

      if (activeListenerCount === 0) {
        window.addEventListener('keydown', handleGlobalKeyDown)
      }
      activeListenerCount += 1

      return () => {
        defaultModalStack.remove(modalId)
        activeListenerCount -= 1
        if (activeListenerCount === 0) {
          window.removeEventListener('keydown', handleGlobalKeyDown)
        }
      }
    },
  )
}
