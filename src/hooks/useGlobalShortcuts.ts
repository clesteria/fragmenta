import { createEffect, onCleanup, type Accessor } from 'solid-js'
import { type FocusDirection, type LogicalFocusAction } from './logicalFocus'
import { defaultModalStack } from './modalStack'
import { hasOpenDismissableLayer } from './useDismissableLayer'

export interface GlobalShortcutHandlers {
  onCreateNote: () => void
  onEditSelectedNote?: () => void
  onShareSelectedNote?: () => void
  onSelectAllNotes?: () => void
  onToggleBundleChains: () => void
  onToggleLayoutMode: () => void
  onToggleTheme: () => void
  onFocusSearch: () => void
  onToggleSidebar: () => void
  onOpenHelp: () => void
  onSyncPending?: () => void
  onDiscardPending?: () => void
  onUndo?: () => void
  onClearFilters?: () => void
  onLogicalFocusAction?: (action: LogicalFocusAction) => boolean
  onTriggerBulkAction?: (index: number) => boolean
}

export interface GlobalShortcutContext {
  canSyncPending?: boolean
  canUndo?: boolean
  canClearFilters?: boolean
  canSelectAll?: boolean
  canEditSelected?: boolean
  canShareSelected?: boolean
  canTriggerBulkAction?: boolean
  isInteractiveTarget?: boolean
  shiftKey?: boolean
  modKey?: boolean
}

export interface UseGlobalShortcutsOptions {
  handlers: GlobalShortcutHandlers
  isReadOnly: Accessor<boolean> | boolean
  canSyncPending?: Accessor<boolean> | boolean
  canUndo?: Accessor<boolean> | boolean
  canClearFilters?: Accessor<boolean> | boolean
  canSelectAll?: Accessor<boolean> | boolean
  canEditSelected?: Accessor<boolean> | boolean
  canShareSelected?: Accessor<boolean> | boolean
  canTriggerBulkAction?: Accessor<boolean> | boolean
  /** ヘルプモーダルなど modalStack 外のオーバーレイ表示中などに無効化するフラグ */
  enabled?: Accessor<boolean> | boolean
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
 * フォーカス先が Enter キーで自身のクリックを発火するインタラクティブ要素かを判定する。
 */
export function isInteractiveElementTarget(
  target: EventTarget | null,
): boolean {
  if (!target || typeof target !== 'object') return false
  const el = target as { closest?: (selector: string) => unknown }
  if (typeof el.closest !== 'function') return false
  return (
    el.closest(
      'button, a, input, textarea, select, [role="button"], [role="menuitem"]',
    ) !== null
  )
}

const MOD_ALLOWED_KEYS = new Set(['a', 's', 'z', 'd'])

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
  if (e.altKey) return false
  if ((e.ctrlKey || e.metaKey) && !MOD_ALLOWED_KEYS.has(e.key.toLowerCase())) {
    return false
  }
  if (isEditableTarget(e.target)) return false
  if (hasOverlayOpen) return false
  return true
}

const ARROW_KEY_TO_DIRECTION: Record<string, FocusDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

/**
 * 押下されたキーに対応するグローバルショートカットを実行する。
 * 処理した場合は true を返す。
 */
export function dispatchGlobalShortcut(
  key: string,
  handlers: GlobalShortcutHandlers,
  isReadOnly: boolean,
  context?: GlobalShortcutContext,
): boolean {
  if (context?.modKey) {
    const lowerKey = key.toLowerCase()
    if (
      lowerKey === 'a' &&
      !context.shiftKey &&
      !isReadOnly &&
      context.canSelectAll !== false &&
      handlers.onSelectAllNotes
    ) {
      handlers.onSelectAllNotes()
      return true
    }
    if (lowerKey === 's' && !context.shiftKey) {
      if (!isReadOnly && context.canSyncPending) {
        handlers.onSyncPending?.()
      }
      return true
    }
    if (lowerKey === 'd' && context.shiftKey) {
      if (!isReadOnly && context.canSyncPending) {
        handlers.onDiscardPending?.()
      }
      return true
    }
    if (
      lowerKey === 'z' &&
      !context.shiftKey &&
      context.canUndo &&
      handlers.onUndo
    ) {
      handlers.onUndo()
      return true
    }
    return false
  }

  const arrowDirection = ARROW_KEY_TO_DIRECTION[key]
  if (arrowDirection) {
    return (
      handlers.onLogicalFocusAction?.({
        type: 'move',
        direction: arrowDirection,
      }) ?? false
    )
  }

  if (key === 'Home' || key === 'End') {
    if (context?.shiftKey) return false
    return (
      handlers.onLogicalFocusAction?.({
        type: 'moveToEdge',
        edge: key === 'Home' ? 'start' : 'end',
      }) ?? false
    )
  }

  if (key === 'Enter') {
    if (context?.isInteractiveTarget) return false
    return handlers.onLogicalFocusAction?.({ type: 'confirm' }) ?? false
  }

  if (key === ' ') {
    if (isReadOnly || context?.isInteractiveTarget) return false
    return handlers.onLogicalFocusAction?.({ type: 'toggleSelect' }) ?? false
  }

  if (key === 'Escape') {
    if (handlers.onLogicalFocusAction?.({ type: 'cancel' })) {
      return true
    }
    if (!context?.canClearFilters || !handlers.onClearFilters) {
      return false
    }
    handlers.onClearFilters()
    return true
  }

  if (/^[1-9]$/.test(key)) {
    if (!context?.canTriggerBulkAction || !handlers.onTriggerBulkAction) {
      return false
    }
    return handlers.onTriggerBulkAction(Number(key) - 1)
  }

  switch (key) {
    case 'n':
      if (isReadOnly) return false
      handlers.onCreateNote()
      return true
    case 'e':
      if (
        isReadOnly ||
        !context?.canEditSelected ||
        !handlers.onEditSelectedNote
      ) {
        return false
      }
      handlers.onEditSelectedNote()
      return true
    case 's':
      if (!context?.canShareSelected || !handlers.onShareSelectedNote) {
        return false
      }
      handlers.onShareSelectedNote()
      return true
    case 'c':
      handlers.onToggleBundleChains()
      return true
    case 'l':
      handlers.onToggleLayoutMode()
      return true
    case 't':
      handlers.onToggleTheme()
      return true
    case '/':
      handlers.onFocusSearch()
      return true
    case 'b':
      handlers.onToggleSidebar()
      return true
    case '?':
      handlers.onOpenHelp()
      return true
    default:
      return false
  }
}

function readBool(
  val: Accessor<boolean> | boolean | undefined,
  fallback: boolean,
): boolean {
  if (val === undefined) return fallback
  return typeof val === 'function' ? val() : val
}

/**
 * 閲覧・一覧画面向けのグローバルショートカット（n / e / c / l / t / / / b / ? / Cmd+A・S・Z・Shift+D）を管理する。
 */
export function useGlobalShortcuts(options: UseGlobalShortcutsOptions): void {
  createEffect(() => {
    if (!readBool(options.enabled, true)) return

    const handleKeyDown = (e: KeyboardEvent) => {
      const hasOverlayOpen =
        defaultModalStack.size() > 0 || hasOpenDismissableLayer()
      if (!shouldHandleGlobalShortcut(e, hasOverlayOpen)) return

      if (
        dispatchGlobalShortcut(
          e.key,
          options.handlers,
          readBool(options.isReadOnly, false),
          {
            canSyncPending: readBool(options.canSyncPending, false),
            canUndo: readBool(options.canUndo, false),
            canClearFilters: readBool(options.canClearFilters, false),
            canSelectAll: readBool(options.canSelectAll, true),
            canEditSelected: readBool(options.canEditSelected, false),
            canShareSelected: readBool(options.canShareSelected, false),
            canTriggerBulkAction: readBool(options.canTriggerBulkAction, false),
            isInteractiveTarget: isInteractiveElementTarget(e.target),
            shiftKey: e.shiftKey,
            modKey: e.ctrlKey || e.metaKey,
          },
        )
      ) {
        e.preventDefault()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    onCleanup(() => {
      window.removeEventListener('keydown', handleKeyDown)
    })
  })
}
