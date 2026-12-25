import { describe, expect, it, vi } from 'vitest'
import {
  formatShortcutKeys,
  GLOBAL_SHORTCUT_BINDINGS,
  MOD_ALLOWED_KEYS,
  SCOPED_SHORTCUT_BINDINGS,
  SHORTCUT_COMMAND_META,
  SHORTCUT_HELP_GROUPS,
} from './shortcutDefinitions'
import {
  dispatchGlobalShortcut,
  isEditableTarget,
  shouldHandleGlobalShortcut,
} from './useGlobalShortcuts'

describe('useGlobalShortcuts helpers', () => {
  it('isEditableTarget は入力要素と contentEditable を判定する', () => {
    expect(
      isEditableTarget({ tagName: 'INPUT' } as unknown as EventTarget),
    ).toBe(true)
    expect(
      isEditableTarget({ tagName: 'TEXTAREA' } as unknown as EventTarget),
    ).toBe(true)
    expect(
      isEditableTarget({ tagName: 'SELECT' } as unknown as EventTarget),
    ).toBe(true)
    expect(
      isEditableTarget({
        tagName: 'DIV',
        isContentEditable: true,
      } as unknown as EventTarget),
    ).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV' } as unknown as EventTarget)).toBe(
      false,
    )
    expect(isEditableTarget(null)).toBe(false)
  })

  it('shouldHandleGlobalShortcut は Shift を許可し Ctrl/Meta/Alt・IME・オーバーレイ中を抑止する', () => {
    const baseEvent = {
      key: '?',
      isComposing: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      target: { tagName: 'BODY' } as unknown as EventTarget,
    }

    expect(shouldHandleGlobalShortcut(baseEvent, false)).toBe(true)
    expect(
      shouldHandleGlobalShortcut({ ...baseEvent, isComposing: true }, false),
    ).toBe(false)
    expect(
      shouldHandleGlobalShortcut({ ...baseEvent, ctrlKey: true }, false),
    ).toBe(false)
    expect(
      shouldHandleGlobalShortcut({ ...baseEvent, metaKey: true }, false),
    ).toBe(false)
    expect(
      shouldHandleGlobalShortcut(
        { ...baseEvent, key: 'a', ctrlKey: true },
        false,
      ),
    ).toBe(true)
    expect(
      shouldHandleGlobalShortcut(
        { ...baseEvent, key: 'A', metaKey: true },
        false,
      ),
    ).toBe(true)
    expect(
      shouldHandleGlobalShortcut(
        { ...baseEvent, key: 's', ctrlKey: true },
        false,
      ),
    ).toBe(true)
    expect(
      shouldHandleGlobalShortcut(
        { ...baseEvent, key: 'z', metaKey: true },
        false,
      ),
    ).toBe(true)
    expect(
      shouldHandleGlobalShortcut(
        { ...baseEvent, key: 'd', ctrlKey: true },
        false,
      ),
    ).toBe(true)
    expect(
      shouldHandleGlobalShortcut({ ...baseEvent, altKey: true }, false),
    ).toBe(false)
    expect(shouldHandleGlobalShortcut(baseEvent, true)).toBe(false)
    expect(
      shouldHandleGlobalShortcut(
        {
          ...baseEvent,
          target: { tagName: 'INPUT' } as unknown as EventTarget,
        },
        false,
      ),
    ).toBe(false)
  })

  it('dispatchGlobalShortcut は各キーを対応ハンドラへ振り分け、条件外では抑止する', () => {
    const createHandlers = () => ({
      onCreateNote: vi.fn(),
      onEditSelectedNote: vi.fn(),
      onSelectAllNotes: vi.fn(),
      onToggleBundleChains: vi.fn(),
      onToggleLayoutMode: vi.fn(),
      onToggleTheme: vi.fn(),
      onFocusSearch: vi.fn(),
      onToggleSidebar: vi.fn(),
      onOpenHelp: vi.fn(),
      onSyncPending: vi.fn(),
      onDiscardPending: vi.fn(),
      onUndo: vi.fn(),
      onClearFilters: vi.fn(),
    })

    const writable = createHandlers()
    expect(
      dispatchGlobalShortcut('n', writable, false, {
        canSyncPending: true,
        canUndo: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('e', writable, false, {
        canEditSelected: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('e', writable, false, {
        canEditSelected: false,
      }),
    ).toBe(false)
    expect(dispatchGlobalShortcut('C', writable, false)).toBe(true)
    expect(
      dispatchGlobalShortcut('c', writable, false, { shiftKey: true }),
    ).toBe(true)
    expect(dispatchGlobalShortcut('l', writable, false)).toBe(false)
    expect(dispatchGlobalShortcut('t', writable, false)).toBe(false)
    expect(dispatchGlobalShortcut('L', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('T', writable, false)).toBe(true)
    expect(
      dispatchGlobalShortcut('s', writable, false, {
        modKey: true,
        canSyncPending: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('D', writable, false, {
        modKey: true,
        shiftKey: true,
        canSyncPending: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('z', writable, false, {
        modKey: true,
        canUndo: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('Escape', writable, false, {
        canClearFilters: true,
      }),
    ).toBe(true)
    expect(dispatchGlobalShortcut('/', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('b', writable, false)).toBe(false)
    expect(dispatchGlobalShortcut('B', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('?', writable, false)).toBe(true)
    expect(
      dispatchGlobalShortcut('a', writable, false, {
        modKey: true,
        canSelectAll: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('a', writable, false, {
        modKey: true,
        canSelectAll: false,
      }),
    ).toBe(false)
    expect(dispatchGlobalShortcut('z', writable, false)).toBe(false)

    // 条件未達時・旧キー（p / u）・誤修飾時は発火しない（Cmd/Ctrl+S と Cmd/Ctrl+Shift+D は標準動作抑止のため true）
    expect(
      dispatchGlobalShortcut('p', writable, false, { canSyncPending: true }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('u', writable, false, { canUndo: true }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('s', writable, false, {
        modKey: true,
        canSyncPending: false,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('d', writable, false, {
        modKey: true,
        shiftKey: false,
        canSyncPending: true,
      }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('d', writable, false, {
        modKey: true,
        shiftKey: true,
        canSyncPending: false,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('z', writable, false, {
        modKey: true,
        canUndo: false,
      }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('z', writable, false, {
        modKey: true,
        shiftKey: true,
        canUndo: true,
      }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('Escape', writable, false, {
        canClearFilters: false,
      }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('x', writable, false, { canClearFilters: true }),
    ).toBe(false)

    expect(writable.onCreateNote).toHaveBeenCalledTimes(1)
    expect(writable.onEditSelectedNote).toHaveBeenCalledTimes(1)
    expect(writable.onSelectAllNotes).toHaveBeenCalledTimes(1)
    expect(writable.onToggleBundleChains).toHaveBeenCalledTimes(2)
    expect(writable.onToggleLayoutMode).toHaveBeenCalledTimes(1)
    expect(writable.onToggleTheme).toHaveBeenCalledTimes(1)
    expect(writable.onSyncPending).toHaveBeenCalledTimes(1)
    expect(writable.onDiscardPending).toHaveBeenCalledTimes(1)
    expect(writable.onUndo).toHaveBeenCalledTimes(1)
    expect(writable.onClearFilters).toHaveBeenCalledTimes(1)
    expect(writable.onFocusSearch).toHaveBeenCalledTimes(1)
    expect(writable.onToggleSidebar).toHaveBeenCalledTimes(1)
    expect(writable.onOpenHelp).toHaveBeenCalledTimes(1)

    const readOnly = createHandlers()
    expect(dispatchGlobalShortcut('n', readOnly, true)).toBe(false)
    expect(
      dispatchGlobalShortcut('e', readOnly, true, { canEditSelected: true }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('a', readOnly, true, {
        modKey: true,
        canSelectAll: true,
      }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('s', readOnly, true, {
        modKey: true,
        canSyncPending: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('d', readOnly, true, {
        modKey: true,
        shiftKey: true,
        canSyncPending: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('z', readOnly, true, {
        modKey: true,
        canUndo: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('z', readOnly, true, {
        modKey: true,
        canUndo: false,
      }),
    ).toBe(false)
    expect(dispatchGlobalShortcut('C', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('c', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('p', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('g', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('G', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('h', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('Delete', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('Backspace', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('l', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('t', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('L', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('T', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('/', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('b', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('B', readOnly, true)).toBe(true)
    expect(
      dispatchGlobalShortcut('Escape', readOnly, true, {
        canClearFilters: true,
      }),
    ).toBe(true)
    expect(dispatchGlobalShortcut('?', readOnly, true)).toBe(true)

    const shareHandler = vi.fn()
    expect(
      dispatchGlobalShortcut(
        's',
        { ...readOnly, onShareSelectedNote: shareHandler },
        true,
        {
          canShareSelected: true,
        },
      ),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut(
        's',
        { ...readOnly, onShareSelectedNote: shareHandler },
        true,
        {
          canShareSelected: false,
        },
      ),
    ).toBe(false)
    expect(shareHandler).toHaveBeenCalledTimes(1)

    expect(readOnly.onCreateNote).not.toHaveBeenCalled()
    expect(readOnly.onEditSelectedNote).not.toHaveBeenCalled()
    expect(readOnly.onSelectAllNotes).not.toHaveBeenCalled()
    expect(readOnly.onSyncPending).not.toHaveBeenCalled()
    expect(readOnly.onDiscardPending).not.toHaveBeenCalled()
    expect(readOnly.onUndo).toHaveBeenCalledTimes(1)
    expect(readOnly.onToggleBundleChains).toHaveBeenCalledTimes(1)
    expect(readOnly.onToggleLayoutMode).toHaveBeenCalledTimes(1)
    expect(readOnly.onToggleTheme).toHaveBeenCalledTimes(1)
    expect(readOnly.onFocusSearch).toHaveBeenCalledTimes(1)
    expect(readOnly.onToggleSidebar).toHaveBeenCalledTimes(1)
    expect(readOnly.onClearFilters).toHaveBeenCalledTimes(1)
    expect(readOnly.onOpenHelp).toHaveBeenCalledTimes(1)
  })

  it('方向キー・Enter・Escape・機能別カード操作・上部バー開閉を論理フォーカスへ振り分ける', () => {
    const onLogicalFocusAction = vi.fn().mockReturnValue(true)
    const handlers = {
      onCreateNote: vi.fn(),
      onToggleBundleChains: vi.fn(),
      onToggleLayoutMode: vi.fn(),
      onToggleTheme: vi.fn(),
      onFocusSearch: vi.fn(),
      onToggleSidebar: vi.fn(),
      onOpenHelp: vi.fn(),
      onLogicalFocusAction,
    }

    expect(dispatchGlobalShortcut('ArrowUp', handlers, false)).toBe(true)
    expect(dispatchGlobalShortcut('ArrowDown', handlers, false)).toBe(true)
    expect(dispatchGlobalShortcut('ArrowLeft', handlers, false)).toBe(true)
    expect(dispatchGlobalShortcut('ArrowRight', handlers, false)).toBe(true)
    expect(onLogicalFocusAction).toHaveBeenNthCalledWith(1, {
      type: 'move',
      direction: 'up',
    })
    expect(onLogicalFocusAction).toHaveBeenNthCalledWith(2, {
      type: 'move',
      direction: 'down',
    })
    expect(onLogicalFocusAction).toHaveBeenNthCalledWith(3, {
      type: 'move',
      direction: 'left',
    })
    expect(onLogicalFocusAction).toHaveBeenNthCalledWith(4, {
      type: 'move',
      direction: 'right',
    })

    // Home / End は Shift なしのとき moveToEdge を発火する
    expect(dispatchGlobalShortcut('Home', handlers, true)).toBe(true)
    expect(dispatchGlobalShortcut('End', handlers, false)).toBe(true)
    expect(
      dispatchGlobalShortcut('Home', handlers, false, { shiftKey: true }),
    ).toBe(false)
    expect(onLogicalFocusAction).toHaveBeenNthCalledWith(5, {
      type: 'moveToEdge',
      edge: 'start',
    })
    expect(onLogicalFocusAction).toHaveBeenNthCalledWith(6, {
      type: 'moveToEdge',
      edge: 'end',
    })

    // Enter は非インタラクティブ要素上のみ決定アクションを発火する
    expect(
      dispatchGlobalShortcut('Enter', handlers, false, {
        isInteractiveTarget: true,
      }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('Enter', handlers, false, {
        isInteractiveTarget: false,
      }),
    ).toBe(true)
    expect(onLogicalFocusAction).toHaveBeenNthCalledWith(7, { type: 'confirm' })

    // Space は書き込み可能かつ非インタラクティブ要素上のみ選択トグルを発火する
    expect(dispatchGlobalShortcut(' ', handlers, true)).toBe(false)
    expect(
      dispatchGlobalShortcut(' ', handlers, false, {
        isInteractiveTarget: true,
      }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut(' ', handlers, false, {
        isInteractiveTarget: false,
      }),
    ).toBe(true)
    expect(onLogicalFocusAction).toHaveBeenNthCalledWith(8, {
      type: 'toggleSelect',
    })

    // Escape はキャンセルを発火する
    expect(dispatchGlobalShortcut('Escape', handlers, true)).toBe(true)
    expect(onLogicalFocusAction).toHaveBeenNthCalledWith(9, { type: 'cancel' })

    // 旧数字キー 1〜9 は廃止されている
    expect(dispatchGlobalShortcut('1', handlers, false)).toBe(false)
    expect(dispatchGlobalShortcut('5', handlers, false)).toBe(false)

    // 機能別カード操作キー
    expect(dispatchGlobalShortcut('c', handlers, false)).toBe(true)
    expect(dispatchGlobalShortcut('p', handlers, false)).toBe(true)
    expect(dispatchGlobalShortcut('Delete', handlers, false)).toBe(true)
    expect(dispatchGlobalShortcut('Backspace', handlers, false)).toBe(true)
    expect(dispatchGlobalShortcut('g', handlers, false)).toBe(true)
    expect(dispatchGlobalShortcut('G', handlers, false)).toBe(true)
    expect(dispatchGlobalShortcut('h', handlers, false)).toBe(true)
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'noteAction',
      action: 'createLinked',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'noteAction',
      action: 'togglePin',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'noteAction',
      action: 'delete',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'noteAction',
      action: 'addTags',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'noteAction',
      action: 'removeTags',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'noteAction',
      action: 'changeColor',
    })

    // Shift 付き上部バー・グローバル開閉（Read-Only でも有効）
    expect(
      dispatchGlobalShortcut('w', handlers, true, { shiftKey: true }),
    ).toBe(true)
    expect(dispatchGlobalShortcut('M', handlers, true)).toBe(true)
    expect(dispatchGlobalShortcut('S', handlers, true)).toBe(true)
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'toggleTopBarMenu',
      menu: 'workspace',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'toggleTopBarMenu',
      menu: 'appMenu',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'toggleTopBarMenu',
      menu: 'sort',
    })

    // Delete / Backspace は入力要素上では shouldHandleGlobalShortcut で抑止
    expect(
      shouldHandleGlobalShortcut(
        {
          key: 'Backspace',
          isComposing: false,
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          target: { tagName: 'INPUT' } as unknown as EventTarget,
        },
        false,
      ),
    ).toBe(false)
    expect(
      shouldHandleGlobalShortcut(
        {
          key: 'Delete',
          isComposing: false,
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          target: { tagName: 'TEXTAREA' } as unknown as EventTarget,
        },
        false,
      ),
    ).toBe(false)
  })

  it('Tab で moveRegion を発火し、Shift+Tab は対象外とする', () => {
    const onLogicalFocusAction = vi.fn(() => true)
    const handlers = {
      onCreateNote: vi.fn(),
      onToggleBundleChains: vi.fn(),
      onToggleLayoutMode: vi.fn(),
      onToggleTheme: vi.fn(),
      onFocusSearch: vi.fn(),
      onToggleSidebar: vi.fn(),
      onOpenHelp: vi.fn(),
      onLogicalFocusAction,
    }

    expect(dispatchGlobalShortcut('Tab', handlers, false)).toBe(true)
    expect(onLogicalFocusAction).toHaveBeenCalledWith({ type: 'moveRegion' })

    expect(
      dispatchGlobalShortcut('Tab', handlers, false, { shiftKey: true }),
    ).toBe(false)
  })

  it('sidebar 領域では項目操作キーのみディスパッチし、メインの e/s 等を誤爆しない', () => {
    const onLogicalFocusAction = vi.fn(() => true)
    const onEditSelectedNote = vi.fn()
    const onShareSelectedNote = vi.fn()
    const handlers = {
      onCreateNote: vi.fn(),
      onToggleBundleChains: vi.fn(),
      onToggleLayoutMode: vi.fn(),
      onToggleTheme: vi.fn(),
      onFocusSearch: vi.fn(),
      onToggleSidebar: vi.fn(),
      onOpenHelp: vi.fn(),
      onLogicalFocusAction,
      onEditSelectedNote,
      onShareSelectedNote,
    }
    const sidebarCtx = {
      focusRegion: 'sidebar' as const,
      canEditSelected: true,
      canShareSelected: true,
    }

    expect(dispatchGlobalShortcut('i', handlers, false, sidebarCtx)).toBe(true)
    expect(dispatchGlobalShortcut('e', handlers, false, sidebarCtx)).toBe(true)
    expect(dispatchGlobalShortcut('Delete', handlers, false, sidebarCtx)).toBe(
      true,
    )
    expect(
      dispatchGlobalShortcut('Backspace', handlers, false, sidebarCtx),
    ).toBe(true)
    expect(dispatchGlobalShortcut('r', handlers, false, sidebarCtx)).toBe(true)
    expect(dispatchGlobalShortcut('s', handlers, false, sidebarCtx)).toBe(true)
    expect(dispatchGlobalShortcut('a', handlers, false, sidebarCtx)).toBe(true)

    expect(onEditSelectedNote).not.toHaveBeenCalled()
    expect(onShareSelectedNote).not.toHaveBeenCalled()
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'sidebarAction',
      action: 'include',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'sidebarAction',
      action: 'exclude',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'sidebarAction',
      action: 'delete',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'sidebarAction',
      action: 'rename',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'sidebarAction',
      action: 'editDeck',
    })
    expect(onLogicalFocusAction).toHaveBeenCalledWith({
      type: 'sidebarAction',
      action: 'addDeck',
    })

    // サイドバーではカード系・左右・Home/End/Space は無効
    expect(
      dispatchGlobalShortcut('ArrowLeft', handlers, false, sidebarCtx),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('ArrowRight', handlers, false, sidebarCtx),
    ).toBe(false)
    expect(dispatchGlobalShortcut('Home', handlers, false, sidebarCtx)).toBe(
      false,
    )
    expect(dispatchGlobalShortcut('End', handlers, false, sidebarCtx)).toBe(
      false,
    )
    expect(dispatchGlobalShortcut(' ', handlers, false, sidebarCtx)).toBe(false)
    expect(dispatchGlobalShortcut('c', handlers, false, sidebarCtx)).toBe(false)
    expect(dispatchGlobalShortcut('g', handlers, false, sidebarCtx)).toBe(false)
    expect(dispatchGlobalShortcut('G', handlers, false, sidebarCtx)).toBe(false)
    expect(dispatchGlobalShortcut('h', handlers, false, sidebarCtx)).toBe(false)

    // Read-Only では i / e のみ有効、編集系は無効
    expect(dispatchGlobalShortcut('i', handlers, true, sidebarCtx)).toBe(true)
    expect(dispatchGlobalShortcut('e', handlers, true, sidebarCtx)).toBe(true)
    expect(dispatchGlobalShortcut('p', handlers, true, sidebarCtx)).toBe(false)
    expect(dispatchGlobalShortcut('Delete', handlers, true, sidebarCtx)).toBe(
      false,
    )
    expect(dispatchGlobalShortcut('r', handlers, true, sidebarCtx)).toBe(false)
    expect(dispatchGlobalShortcut('s', handlers, true, sidebarCtx)).toBe(false)
    expect(dispatchGlobalShortcut('a', handlers, true, sidebarCtx)).toBe(false)
  })

  it('MOD_ALLOWED_KEYS は GLOBAL_SHORTCUT_BINDINGS の modKey エントリから導出される', () => {
    const expected = new Set(
      GLOBAL_SHORTCUT_BINDINGS.filter((b) => b.modKey).map((b) =>
        b.key.toLowerCase(),
      ),
    )
    expect(MOD_ALLOWED_KEYS).toEqual(expected)
    expect(MOD_ALLOWED_KEYS).toEqual(new Set(['a', 's', 'd', 'z']))
  })

  it('Escape は cancel が false のときのみ onClearFilters へフォールバックする', () => {
    const onClearFilters = vi.fn()
    const baseHandlers = {
      onCreateNote: vi.fn(),
      onToggleBundleChains: vi.fn(),
      onToggleLayoutMode: vi.fn(),
      onToggleTheme: vi.fn(),
      onFocusSearch: vi.fn(),
      onToggleSidebar: vi.fn(),
      onOpenHelp: vi.fn(),
      onClearFilters,
    }

    // cancel が処理済みを返す場合、フィルタ解除は呼ばれない
    const cancelHandled = vi.fn(() => true)
    expect(
      dispatchGlobalShortcut(
        'Escape',
        { ...baseHandlers, onLogicalFocusAction: cancelHandled },
        false,
        { canClearFilters: true },
      ),
    ).toBe(true)
    expect(cancelHandled).toHaveBeenCalledWith({ type: 'cancel' })
    expect(onClearFilters).not.toHaveBeenCalled()

    // cancel が未処理の場合、canClearFilters ならフィルタ解除へフォールバックする
    const cancelIgnored = vi.fn(() => false)
    expect(
      dispatchGlobalShortcut(
        'Escape',
        { ...baseHandlers, onLogicalFocusAction: cancelIgnored },
        false,
        { canClearFilters: true },
      ),
    ).toBe(true)
    expect(cancelIgnored).toHaveBeenCalledWith({ type: 'cancel' })
    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })

  it('実行経路外のスコープ定義とヘルプメタデータがコマンド ID で整合する', () => {
    const scopes = new Set(SCOPED_SHORTCUT_BINDINGS.map((b) => b.scope))
    expect(scopes).toEqual(new Set(['sequence', 'editor', 'search', 'focus']))

    expect(formatShortcutKeys('nav.move')).toBe('↑ / ↓ / ← / →')
    expect(formatShortcutKeys('sync.save')).toBe('Cmd / Ctrl + S')
    expect(formatShortcutKeys('sync.discard')).toBe('Cmd / Ctrl + Shift + D')
    expect(formatShortcutKeys('note.copyBody')).toBe('y, y')
    expect(formatShortcutKeys('editor.submit')).toBe('Cmd / Ctrl + Enter')
    expect(formatShortcutKeys('global.cancel')).toBe('Escape')

    for (const group of SHORTCUT_HELP_GROUPS) {
      for (const entry of group.entries) {
        expect(SHORTCUT_COMMAND_META[entry.commandId]).toBeDefined()
        const label = entry.keysOverride ?? formatShortcutKeys(entry.commandId)
        expect(label.length).toBeGreaterThan(0)
      }
    }
  })
})
