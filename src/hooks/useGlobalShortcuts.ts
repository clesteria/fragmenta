import { useEffect, useRef } from 'react'
import { defaultModalStack } from './modalStack'
import { hasOpenDismissableLayer } from './useDismissableLayer'

export interface GlobalShortcutHandlers {
  onCreateNote: () => void
  onEnterSelectionMode: () => void
  onFocusSearch: () => void
  onToggleSidebar: () => void
  onOpenHelp: () => void
}

export interface UseGlobalShortcutsOptions {
  handlers: GlobalShortcutHandlers
  isReadOnly: boolean
  /** ヘルプモーダルなど modalStack 外のオーバーレイ表示中などに無効化するフラグ */
  enabled?: boolean
}

/**
 * フォーカス先がテキスト入力要素（input / textarea / select / contentEditable）かを判定する。
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false
  const el = target as { tagName?: string; isContentEditable?: boolean }
  if (el.isContentEditable) return true
  const tagName = el.tagName?.toUpperCase()
  return tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT'
}

/**
 * キーボードイベントがグローバルショートカットを発火可能な状態かを判定する。
 */
export function shouldHandleGlobalShortcut(
  e: Pick<
    KeyboardEvent,
    'key' | 'isComposing' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target'
  >,
  hasOverlayOpen: boolean,
): boolean {
  if (e.isComposing) return false
  if (e.ctrlKey || e.metaKey || e.altKey) return false
  if (isEditableTarget(e.target)) return false
  if (hasOverlayOpen) return false
  return true
}

/**
 * 閲覧・一覧画面向けのグローバルワンキーショートカット（n / / / b / ?）を管理するフック。
 */
export function useGlobalShortcuts({
  handlers,
  isReadOnly,
  enabled = true,
}: UseGlobalShortcutsOptions): void {
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers

  useEffect(() => {
    if (!enabled) return

    const handleKeyDown = (e: KeyboardEvent) => {
      const hasOverlayOpen =
        defaultModalStack.size() > 0 || hasOpenDismissableLayer()
      if (!shouldHandleGlobalShortcut(e, hasOverlayOpen)) return

      switch (e.key) {
        case 'n':
          if (isReadOnly) return
          e.preventDefault()
          handlersRef.current.onCreateNote()
          break
        case 's':
          if (isReadOnly) return
          e.preventDefault()
          handlersRef.current.onEnterSelectionMode()
          break
        case '/':
          e.preventDefault()
          handlersRef.current.onFocusSearch()
          break
        case 'b':
          e.preventDefault()
          handlersRef.current.onToggleSidebar()
          break
        case '?':
          e.preventDefault()
          handlersRef.current.onOpenHelp()
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [enabled, isReadOnly])
}
