import { describe, expect, it } from 'vitest'
import {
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
})
