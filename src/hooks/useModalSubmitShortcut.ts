import { useEffect, useRef } from 'react'

export interface UseModalSubmitShortcutOptions {
  onSubmit: () => void
  enabled?: boolean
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
      if (e.isComposing) return
      if (e.key !== 'Enter') return
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return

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
