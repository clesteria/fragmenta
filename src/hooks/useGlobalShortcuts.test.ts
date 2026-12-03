import { describe, expect, it, vi } from 'vitest'
import {
  dispatchGlobalShortcut,
  isEditableTarget,
  shouldHandleGlobalShortcut,
} from './useGlobalShortcuts'

describe('useGlobalShortcuts helpers', () => {
  it('isEditableTarget は入力要素と contentEditable を判定する', () => {
    expect(isEditableTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(
      true,
    )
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
    expect(shouldHandleGlobalShortcut({ ...baseEvent, isComposing: true }, false)).toBe(false)
    expect(shouldHandleGlobalShortcut({ ...baseEvent, ctrlKey: true }, false)).toBe(false)
    expect(shouldHandleGlobalShortcut({ ...baseEvent, metaKey: true }, false)).toBe(false)
    expect(shouldHandleGlobalShortcut({ ...baseEvent, key: 'a', ctrlKey: true }, false)).toBe(true)
    expect(shouldHandleGlobalShortcut({ ...baseEvent, key: 'A', metaKey: true }, false)).toBe(true)
    expect(shouldHandleGlobalShortcut({ ...baseEvent, altKey: true }, false)).toBe(false)
    expect(shouldHandleGlobalShortcut(baseEvent, true)).toBe(false)
    expect(
      shouldHandleGlobalShortcut(
        { ...baseEvent, target: { tagName: 'INPUT' } as unknown as EventTarget },
        false,
      ),
    ).toBe(false)
  })

  it('dispatchGlobalShortcut は各キーを対応ハンドラへ振り分け、条件外では抑止する', () => {
    const createHandlers = () => ({
      onCreateNote: vi.fn(),
      onEditSelectedNote: vi.fn(),
      onFocusSelectedNote: vi.fn(),
      onSelectAllNotes: vi.fn(),
      onToggleBundleChains: vi.fn(),
      onToggleLayoutMode: vi.fn(),
      onToggleTheme: vi.fn(),
      onFocusSearch: vi.fn(),
      onToggleSidebar: vi.fn(),
      onOpenHelp: vi.fn(),
      onSyncPending: vi.fn(),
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
    expect(
      dispatchGlobalShortcut('f', writable, false, {
        canFocusSelected: true,
      }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('f', writable, false, {
        canFocusSelected: false,
      }),
    ).toBe(false)
    expect(dispatchGlobalShortcut('c', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('l', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('t', writable, false)).toBe(true)
    expect(
      dispatchGlobalShortcut('p', writable, false, { canSyncPending: true }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('u', writable, false, { canUndo: true }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('x', writable, false, {
        canClearFilters: true,
      }),
    ).toBe(true)
    expect(dispatchGlobalShortcut('/', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('b', writable, false)).toBe(true)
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

    // 条件未達時や旧 Shift+Escape は発火しない
    expect(
      dispatchGlobalShortcut('p', writable, false, { canSyncPending: false }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('u', writable, false, { canUndo: false }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('x', writable, false, {
        canClearFilters: false,
      }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('Escape', writable, false, {
        shiftKey: true,
        canClearFilters: true,
      }),
    ).toBe(false)

    expect(writable.onCreateNote).toHaveBeenCalledTimes(1)
    expect(writable.onEditSelectedNote).toHaveBeenCalledTimes(1)
    expect(writable.onFocusSelectedNote).toHaveBeenCalledTimes(1)
    expect(writable.onSelectAllNotes).toHaveBeenCalledTimes(1)
    expect(writable.onToggleBundleChains).toHaveBeenCalledTimes(1)
    expect(writable.onToggleLayoutMode).toHaveBeenCalledTimes(1)
    expect(writable.onToggleTheme).toHaveBeenCalledTimes(1)
    expect(writable.onSyncPending).toHaveBeenCalledTimes(1)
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
      dispatchGlobalShortcut('f', readOnly, true, { canFocusSelected: true }),
    ).toBe(true)
    expect(
      dispatchGlobalShortcut('f', readOnly, true, { canFocusSelected: false }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('a', readOnly, true, {
        modKey: true,
        canSelectAll: true,
      }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('p', readOnly, true, { canSyncPending: true }),
    ).toBe(false)
    expect(
      dispatchGlobalShortcut('u', readOnly, true, { canUndo: true }),
    ).toBe(false)
    expect(dispatchGlobalShortcut('c', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('l', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('t', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('/', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('b', readOnly, true)).toBe(true)
    expect(
      dispatchGlobalShortcut('x', readOnly, true, { canClearFilters: true }),
    ).toBe(true)
    expect(dispatchGlobalShortcut('?', readOnly, true)).toBe(true)

    expect(readOnly.onCreateNote).not.toHaveBeenCalled()
    expect(readOnly.onEditSelectedNote).not.toHaveBeenCalled()
    expect(readOnly.onFocusSelectedNote).toHaveBeenCalledTimes(1)
    expect(readOnly.onSelectAllNotes).not.toHaveBeenCalled()
    expect(readOnly.onSyncPending).not.toHaveBeenCalled()
    expect(readOnly.onUndo).not.toHaveBeenCalled()
    expect(readOnly.onToggleBundleChains).toHaveBeenCalledTimes(1)
    expect(readOnly.onToggleLayoutMode).toHaveBeenCalledTimes(1)
    expect(readOnly.onToggleTheme).toHaveBeenCalledTimes(1)
    expect(readOnly.onFocusSearch).toHaveBeenCalledTimes(1)
    expect(readOnly.onToggleSidebar).toHaveBeenCalledTimes(1)
    expect(readOnly.onClearFilters).toHaveBeenCalledTimes(1)
    expect(readOnly.onOpenHelp).toHaveBeenCalledTimes(1)
  })
})
