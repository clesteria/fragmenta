import { createEffect, type Accessor } from 'solid-js'
import {
  type FocusDirection,
  type FocusRegion,
  type LogicalFocusAction,
} from './logicalFocus'
import { createDoubleKeySequence } from './menuNavigation'
import { defaultModalStack } from './modalStack'
import {
  GLOBAL_SHORTCUT_BINDINGS,
  MOD_ALLOWED_KEYS,
  type GlobalShortcutBinding,
  type ShortcutCommandId,
  type ShortcutRegion,
} from './shortcutDefinitions'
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

interface DispatchExecutionContext {
  key: string
  handlers: GlobalShortcutHandlers
  context?: GlobalShortcutContext
}

type CommandExecutor = (exec: DispatchExecutionContext) => boolean

const GLOBAL_COMMAND_EXECUTORS: Partial<
  Record<ShortcutCommandId, CommandExecutor>
> = {
  'note.selectAll': ({ handlers, context }) => {
    if (context?.canSelectAll === false || !handlers.onSelectAllNotes) {
      return false
    }
    handlers.onSelectAllNotes()
    return true
  },
  'sync.save': ({ handlers, context }) => {
    if (!context?.canSyncPending) return false
    handlers.onSyncPending?.()
    return true
  },
  'sync.discard': ({ handlers, context }) => {
    if (!context?.canSyncPending) return false
    handlers.onDiscardPending?.()
    return true
  },
  'note.undo': ({ handlers, context }) => {
    if (!context?.canUndo || !handlers.onUndo) return false
    handlers.onUndo()
    return true
  },
  'nav.moveRegion': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({ type: 'moveRegion' }) ?? false,
  'nav.move': ({ key, handlers }) => {
    const direction = ARROW_KEY_TO_DIRECTION[key]
    if (!direction) return false
    return (
      handlers.onLogicalFocusAction?.({
        type: 'move',
        direction,
      }) ?? false
    )
  },
  'nav.moveEdge': ({ key, handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'moveToEdge',
      edge: key === 'Home' ? 'start' : 'end',
    }) ?? false,
  'nav.confirm': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({ type: 'confirm' }) ?? false,
  'note.toggleSelect': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({ type: 'toggleSelect' }) ?? false,
  'note.delete': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'noteAction',
      action: 'delete',
    }) ?? false,
  'sidebar.delete': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'sidebarAction',
      action: 'delete',
    }) ?? false,
  'display.toggleBundleChains': ({ handlers }) => {
    handlers.onToggleBundleChains()
    return true
  },
  'note.removeTags': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'noteAction',
      action: 'removeTags',
    }) ?? false,
  'display.toggleWorkspaceMenu': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'toggleTopBarMenu',
      menu: 'workspace',
    }) ?? false,
  'display.toggleAppMenu': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'toggleTopBarMenu',
      menu: 'appMenu',
    }) ?? false,
  'display.toggleSortMenu': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'toggleTopBarMenu',
      menu: 'sort',
    }) ?? false,
  'display.toggleLayout': ({ handlers }) => {
    handlers.onToggleLayoutMode()
    return true
  },
  'display.toggleTheme': ({ handlers }) => {
    handlers.onToggleTheme()
    return true
  },
  'display.toggleSidebar': ({ handlers }) => {
    handlers.onToggleSidebar()
    return true
  },
  'help.open': ({ handlers }) => {
    handlers.onOpenHelp()
    return true
  },
  'search.focus': ({ handlers }) => {
    handlers.onFocusSearch()
    return true
  },
  'note.create': ({ handlers }) => {
    handlers.onCreateNote()
    return true
  },
  'sidebar.include': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'sidebarAction',
      action: 'include',
    }) ?? false,
  'sidebar.exclude': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'sidebarAction',
      action: 'exclude',
    }) ?? false,
  'sidebar.rename': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'sidebarAction',
      action: 'rename',
    }) ?? false,
  'sidebar.editDeck': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'sidebarAction',
      action: 'editDeck',
    }) ?? false,
  'sidebar.addDeck': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'sidebarAction',
      action: 'addDeck',
    }) ?? false,
  'note.edit': ({ handlers, context }) => {
    if (!context?.canEditSelected || !handlers.onEditSelectedNote) {
      return false
    }
    handlers.onEditSelectedNote()
    return true
  },
  'note.share': ({ handlers, context }) => {
    if (!context?.canShareSelected || !handlers.onShareSelectedNote) {
      return false
    }
    handlers.onShareSelectedNote()
    return true
  },
  'note.createLinked': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'noteAction',
      action: 'createLinked',
    }) ?? false,
  'note.togglePin': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'noteAction',
      action: 'togglePin',
    }) ?? false,
  'note.addTags': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'noteAction',
      action: 'addTags',
    }) ?? false,
  'note.changeColor': ({ handlers }) =>
    handlers.onLogicalFocusAction?.({
      type: 'noteAction',
      action: 'changeColor',
    }) ?? false,
}

function matchesRegion(
  region: ShortcutRegion | undefined,
  isSidebarRegion: boolean,
): boolean {
  if (!region || region === 'any') return true
  return region === 'sidebar' ? isSidebarRegion : !isSidebarRegion
}

function matchesGlobalBinding(
  binding: GlobalShortcutBinding,
  key: string,
  lowerKey: string,
  modKey: boolean,
  effectiveShiftKey: boolean,
  isSidebarRegion: boolean,
): boolean {
  if (Boolean(binding.modKey) !== modKey) return false
  if (
    binding.shiftKey !== 'any' &&
    Boolean(binding.shiftKey) !== effectiveShiftKey
  ) {
    return false
  }
  if (!matchesRegion(binding.region, isSidebarRegion)) return false
  if (binding.key.length === 1) {
    return lowerKey === binding.key.toLowerCase()
  }
  return key === binding.key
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
  const modKey = Boolean(context?.modKey)
  const lowerKey = key.toLowerCase()
  // modKey 併用時は大文字入力（例: Cmd+A）でも context.shiftKey をそのまま信頼する
  const effectiveShiftKey = modKey
    ? Boolean(context?.shiftKey)
    : Boolean(context?.shiftKey) ||
      (key !== lowerKey && key === key.toUpperCase())
  const isSidebarRegion = context?.focusRegion === 'sidebar'

  // Escape の 2 段フォールバック（cancel → フィルタ解除）は性質が異なるため早期分岐で明示的に扱う
  if (!modKey && key === 'Escape') {
    if (handlers.onLogicalFocusAction?.({ type: 'cancel' })) {
      return true
    }
    if (!context?.canClearFilters || !handlers.onClearFilters) {
      return false
    }
    handlers.onClearFilters()
    return true
  }

  const binding = GLOBAL_SHORTCUT_BINDINGS.find((entry) =>
    matchesGlobalBinding(
      entry,
      key,
      lowerKey,
      modKey,
      effectiveShiftKey,
      isSidebarRegion,
    ),
  )
  if (!binding) return false

  if (binding.disallowInteractiveTarget && context?.isInteractiveTarget) {
    return false
  }

  if (isReadOnly && binding.allowReadOnly === false) {
    return Boolean(binding.consumeWhenDisabled)
  }

  const executor = GLOBAL_COMMAND_EXECUTORS[binding.commandId]
  const handled = executor ? executor({ key, handlers, context }) : false

  return handled || Boolean(binding.consumeWhenDisabled)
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

  createEffect(
    () => ({
      focusRegion: options.focusRegion?.() as FocusRegion | undefined,
      enabled: readBool(options.enabled, true),
    }),
    ({ focusRegion, enabled }) => {
      // フォーカス領域変更時または無効化（オーバーレイ表示）時に待機状態をリセットする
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
        const currentFocusRegion =
          (options.focusRegion?.() as FocusRegion | undefined) ?? focusRegion
        if (!modKey && !e.shiftKey && e.key === 'y') {
          if (
            currentFocusRegion === 'sidebar' ||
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
                type: 'noteAction',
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
              focusRegion: currentFocusRegion,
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
      return () => {
        yankSequence.reset()
        window.removeEventListener('keydown', handleKeyDown)
      }
    },
  )
}
