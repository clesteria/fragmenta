import { createEffect, onCleanup, type Accessor } from 'solid-js'
import {
  type FocusDirection,
  type FocusRegion,
  type LogicalFocusAction,
} from './logicalFocus'
import { createDoubleKeySequence } from './menuNavigation'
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
}

export interface GlobalShortcutContext {
  canSyncPending?: boolean
  canUndo?: boolean
  canClearFilters?: boolean
  canSelectAll?: boolean
  canEditSelected?: boolean
  canShareSelected?: boolean
  canCopySelected?: boolean
  focusRegion?: FocusRegion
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
  canCopySelected?: Accessor<boolean> | boolean
  /** フォーカス領域の識別子（変更時に `y, y` などの待機状態をリセットする） */
  focusRegion?: Accessor<string>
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

  const isSidebarRegion = context?.focusRegion === 'sidebar'

  if (key === 'Tab') {
    if (context?.shiftKey) return false
    return handlers.onLogicalFocusAction?.({ type: 'moveRegion' }) ?? false
  }

  const arrowDirection = ARROW_KEY_TO_DIRECTION[key]
  if (arrowDirection) {
    if (
      isSidebarRegion &&
      arrowDirection !== 'up' &&
      arrowDirection !== 'down'
    ) {
      return false
    }
    return (
      handlers.onLogicalFocusAction?.({
        type: 'move',
        direction: arrowDirection,
      }) ?? false
    )
  }

  if (key === 'Home' || key === 'End') {
    if (isSidebarRegion || context?.shiftKey) return false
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
    if (isSidebarRegion || isReadOnly || context?.isInteractiveTarget) {
      return false
    }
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

  if (key === 'Delete' || key === 'Backspace') {
    if (isReadOnly || context?.shiftKey) return false
    return (
      handlers.onLogicalFocusAction?.(
        isSidebarRegion
          ? { type: 'sidebarAction', action: 'delete' }
          : { type: 'cardAction', action: 'delete' },
      ) ?? false
    )
  }

  const lowerKey = key.toLowerCase()
  const isShift = Boolean(context?.shiftKey) || (key !== lowerKey && key === key.toUpperCase())

  if (isShift) {
    switch (lowerKey) {
      case 'c':
        handlers.onToggleBundleChains()
        return true
      case 'g':
        if (isSidebarRegion || isReadOnly) return false
        return (
          handlers.onLogicalFocusAction?.({
            type: 'cardAction',
            action: 'removeTags',
          }) ?? false
        )
      case 'w':
        return (
          handlers.onLogicalFocusAction?.({
            type: 'toggleTopBarMenu',
            menu: 'workspace',
          }) ?? false
        )
      case 'm':
        return (
          handlers.onLogicalFocusAction?.({
            type: 'toggleTopBarMenu',
            menu: 'appMenu',
          }) ?? false
        )
      case 's':
        return (
          handlers.onLogicalFocusAction?.({
            type: 'toggleTopBarMenu',
            menu: 'sort',
          }) ?? false
        )
      case 'b':
        return (
          handlers.onLogicalFocusAction?.({
            type: 'toggleTopBarMenu',
            menu: 'notifications',
          }) ?? false
        )
      case '?':
        handlers.onOpenHelp()
        return true
      default:
        return false
    }
  }

  if (isSidebarRegion) {
    switch (key) {
      case 'i':
        return (
          handlers.onLogicalFocusAction?.({
            type: 'sidebarAction',
            action: 'include',
          }) ?? false
        )
      case 'e':
        return (
          handlers.onLogicalFocusAction?.({
            type: 'sidebarAction',
            action: 'exclude',
          }) ?? false
        )
      case 'p':
        if (isReadOnly) return false
        return (
          handlers.onLogicalFocusAction?.({
            type: 'sidebarAction',
            action: 'togglePin',
          }) ?? false
        )
      case 'r':
        if (isReadOnly) return false
        return (
          handlers.onLogicalFocusAction?.({
            type: 'sidebarAction',
            action: 'rename',
          }) ?? false
        )
      case 's':
        if (isReadOnly) return false
        return (
          handlers.onLogicalFocusAction?.({
            type: 'sidebarAction',
            action: 'editDeck',
          }) ?? false
        )
      case 'a':
        if (isReadOnly) return false
        return (
          handlers.onLogicalFocusAction?.({
            type: 'sidebarAction',
            action: 'addDeck',
          }) ?? false
        )
      case 'n':
        if (isReadOnly) return false
        handlers.onCreateNote()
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
      if (isReadOnly) return false
      return (
        handlers.onLogicalFocusAction?.({
          type: 'cardAction',
          action: 'createLinked',
        }) ?? false
      )
    case 'p':
      if (isReadOnly) return false
      return (
        handlers.onLogicalFocusAction?.({
          type: 'cardAction',
          action: 'togglePin',
        }) ?? false
      )
    case 'g':
      if (isReadOnly) return false
      return (
        handlers.onLogicalFocusAction?.({
          type: 'cardAction',
          action: 'addTags',
        }) ?? false
      )
    case 'h':
      if (isReadOnly) return false
      return (
        handlers.onLogicalFocusAction?.({
          type: 'cardAction',
          action: 'changeColor',
        }) ?? false
      )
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
 * 閲覧・一覧画面向けのグローバルショートカットを管理する。
 */
export function useGlobalShortcuts(options: UseGlobalShortcutsOptions): void {
  const yankSequence = createDoubleKeySequence()

  createEffect(() => {
    // フォーカス領域変更時または無効化（オーバーレイ表示）時に待機状態をリセットする
    options.focusRegion?.()
    const enabled = readBool(options.enabled, true)
    yankSequence.reset()
    if (!enabled) return

    const handleKeyDown = (e: KeyboardEvent) => {
      const hasOverlayOpen =
        defaultModalStack.size() > 0 || hasOpenDismissableLayer()
      if (!shouldHandleGlobalShortcut(e, hasOverlayOpen)) {
        if (hasOverlayOpen) {
          yankSequence.reset()
        }
        return
      }

      const modKey = e.ctrlKey || e.metaKey
      const focusRegion = options.focusRegion?.() as FocusRegion | undefined
      if (!modKey && !e.shiftKey && e.key === 'y') {
        if (
          focusRegion === 'sidebar' ||
          !readBool(options.canCopySelected, false)
        ) {
          yankSequence.reset()
          return
        }
        const status = yankSequence.handleTargetKey()
        if (status === 'pending') {
          e.preventDefault()
          return
        }
        if (status === 'triggered') {
          if (
            options.handlers.onLogicalFocusAction?.({
              type: 'cardAction',
              action: 'copyBody',
            })
          ) {
            e.preventDefault()
          }
          return
        }
      } else {
        yankSequence.reset()
      }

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
            canCopySelected: readBool(options.canCopySelected, false),
            focusRegion,
            isInteractiveTarget: isInteractiveElementTarget(e.target),
            shiftKey: e.shiftKey,
            modKey,
          },
        )
      ) {
        e.preventDefault()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    onCleanup(() => {
      yankSequence.reset()
      window.removeEventListener('keydown', handleKeyDown)
    })
  })
}
