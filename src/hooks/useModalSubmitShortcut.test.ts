import { describe, expect, it } from 'vitest'
import { shouldHandleModalSubmitShortcut } from './useModalSubmitShortcut'

describe('shouldHandleModalSubmitShortcut', () => {
  const baseEvent = {
    key: 'Enter',
    isComposing: false,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
  }

  it('Cmd+Enter および Ctrl+Enter を許可する', () => {
    expect(
      shouldHandleModalSubmitShortcut({ ...baseEvent, metaKey: true }),
    ).toBe(true)
    expect(
      shouldHandleModalSubmitShortcut({ ...baseEvent, ctrlKey: true }),
    ).toBe(true)
  })

  it('IME変換中・修飾キー不足・Alt/Shift併用・Enter以外を抑止する', () => {
    expect(shouldHandleModalSubmitShortcut(baseEvent)).toBe(false)
    expect(
      shouldHandleModalSubmitShortcut({
        ...baseEvent,
        metaKey: true,
        isComposing: true,
      }),
    ).toBe(false)
    expect(
      shouldHandleModalSubmitShortcut({
        ...baseEvent,
        metaKey: true,
        altKey: true,
      }),
    ).toBe(false)
    expect(
      shouldHandleModalSubmitShortcut({
        ...baseEvent,
        ctrlKey: true,
        shiftKey: true,
      }),
    ).toBe(false)
    expect(
      shouldHandleModalSubmitShortcut({
        ...baseEvent,
        metaKey: true,
        key: 's',
      }),
    ).toBe(false)
  })
})
