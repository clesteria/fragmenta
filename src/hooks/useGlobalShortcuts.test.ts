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
    expect(shouldHandleGlobalShortcut({ ...baseEvent, altKey: true }, false)).toBe(false)
    expect(shouldHandleGlobalShortcut(baseEvent, true)).toBe(false)
    expect(
      shouldHandleGlobalShortcut(
        { ...baseEvent, target: { tagName: 'INPUT' } as unknown as EventTarget },
        false,
      ),
    ).toBe(false)
  })

  it('dispatchGlobalShortcut は各キーを対応ハンドラへ振り分け、閲覧専用時は n / s を抑止する', () => {
    const createHandlers = () => ({
      onCreateNote: vi.fn(),
      onEnterSelectionMode: vi.fn(),
      onToggleBundleChains: vi.fn(),
      onToggleLayoutMode: vi.fn(),
      onFocusSearch: vi.fn(),
      onToggleSidebar: vi.fn(),
      onOpenHelp: vi.fn(),
    })

    const writable = createHandlers()
    expect(dispatchGlobalShortcut('n', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('s', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('c', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('l', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('/', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('b', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('?', writable, false)).toBe(true)
    expect(dispatchGlobalShortcut('x', writable, false)).toBe(false)

    expect(writable.onCreateNote).toHaveBeenCalledTimes(1)
    expect(writable.onEnterSelectionMode).toHaveBeenCalledTimes(1)
    expect(writable.onToggleBundleChains).toHaveBeenCalledTimes(1)
    expect(writable.onToggleLayoutMode).toHaveBeenCalledTimes(1)
    expect(writable.onFocusSearch).toHaveBeenCalledTimes(1)
    expect(writable.onToggleSidebar).toHaveBeenCalledTimes(1)
    expect(writable.onOpenHelp).toHaveBeenCalledTimes(1)

    const readOnly = createHandlers()
    expect(dispatchGlobalShortcut('n', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('s', readOnly, true)).toBe(false)
    expect(dispatchGlobalShortcut('c', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('l', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('/', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('b', readOnly, true)).toBe(true)
    expect(dispatchGlobalShortcut('?', readOnly, true)).toBe(true)

    expect(readOnly.onCreateNote).not.toHaveBeenCalled()
    expect(readOnly.onEnterSelectionMode).not.toHaveBeenCalled()
    expect(readOnly.onToggleBundleChains).toHaveBeenCalledTimes(1)
    expect(readOnly.onToggleLayoutMode).toHaveBeenCalledTimes(1)
    expect(readOnly.onFocusSearch).toHaveBeenCalledTimes(1)
    expect(readOnly.onToggleSidebar).toHaveBeenCalledTimes(1)
    expect(readOnly.onOpenHelp).toHaveBeenCalledTimes(1)
  })
})
