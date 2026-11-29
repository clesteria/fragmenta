import { useEffect, useRef } from 'react'

export interface UseModalSubmitShortcutOptions {
  onSubmit: () => void
  enabled?: boolean
}

/**
 * キーボードイベントがモーダル内確定ショートカット（Cmd/Ctrl + Enter）に該当するか判定する。
 * IME 変換中（isComposing）や Alt/Shift 併用時は対象外とする。
 */
export function shouldHandleModalSubmitShortcut(
  e: Pick<KeyboardEvent, 'key' | 'isComposing' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
): boolean {
  if (e.isComposing) return false
  if (e.key !== 'Enter') return false
  return (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey
}

/**
 * フォーム系モーダル内で Cmd/Ctrl + Enter による確定操作を捕捉するフック。
 * IME 変換中（isComposing）や Alt/Shift 併用時は発火しない。
 */
export function useModalSubmitShortcut({
  onSubmit,
  enabled = true,
}: UseModalSubmitShortcutOptions): void {
  const onSubmitRef = useRef(onSubmit)
  onSubmitRef.current = onSubmit

  useEffect(() => {
    if (!enabled) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!shouldHandleModalSubmitShortcut(e)) return

      e.preventDefault()
      e.stopPropagation()
      onSubmitRef.current()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [enabled])
}
