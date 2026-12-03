import { useEffect, useRef } from 'react'
import { defaultModalStack } from './modalStack'

let activeListenerCount = 0

/**
 * 最前面モーダルの Escape 処理を実行し、消費した場合は既定動作と伝播を抑止する。
 */
export function handleModalEscapeKeyDown(
  e: Pick<
    KeyboardEvent,
    'key' | 'preventDefault' | 'stopPropagation' | 'stopImmediatePropagation'
  >,
  stack = defaultModalStack,
): boolean {
  if (e.key !== 'Escape') return false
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
  enabled?: boolean
}

/**
 * モーダル／ダイアログをグローバルスタックに登録し、
 * Escape キー押下時に常に最前面のモーダルのみを閉じるフック。
 */
export function useModalEscape({
  onEscape,
  enabled = true,
}: UseModalEscapeOptions): void {
  const onEscapeRef = useRef(onEscape)
  onEscapeRef.current = onEscape

  const idRef = useRef<symbol | null>(null)
  if (idRef.current === null) {
    idRef.current = Symbol('modal')
  }

  useEffect(() => {
    if (!enabled) return
    const id = idRef.current!
    defaultModalStack.push(id, () => onEscapeRef.current())

    if (activeListenerCount === 0) {
      window.addEventListener('keydown', handleGlobalKeyDown)
    }
    activeListenerCount += 1

    return () => {
      defaultModalStack.remove(id)
      activeListenerCount -= 1
      if (activeListenerCount === 0) {
        window.removeEventListener('keydown', handleGlobalKeyDown)
      }
    }
  }, [enabled])
}
