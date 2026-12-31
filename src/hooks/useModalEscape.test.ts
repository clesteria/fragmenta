import { describe, expect, it, vi } from 'vitest'
import { ModalStack } from './modalStack'
import { handleModalEscapeKeyDown } from './useModalEscape'

function createKeyEvent(
  key: string,
  extra?: Partial<Pick<KeyboardEvent, 'isComposing' | 'keyCode'>>,
) {
  return {
    key,
    ...extra,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    stopImmediatePropagation: vi.fn(),
  }
}

describe('handleModalEscapeKeyDown', () => {
  it('モーダル登録中に Escape を押すとハンドラを実行し preventDefault と伝播抑止を行う', () => {
    const stack = new ModalStack()
    const onEscape = vi.fn()
    stack.push(Symbol('modal'), onEscape)
    const event = createKeyEvent('Escape')

    expect(handleModalEscapeKeyDown(event, stack)).toBe(true)
    expect(onEscape).toHaveBeenCalledTimes(1)
    expect(event.preventDefault).toHaveBeenCalledTimes(1)
    expect(event.stopPropagation).toHaveBeenCalledTimes(1)
    expect(event.stopImmediatePropagation).toHaveBeenCalledTimes(1)
  })

  it('非 IME 変換中（isComposing: false, keyCode: 27）の Escape でも最前面ハンドラを実行する', () => {
    const stack = new ModalStack()
    const topOnEscape = vi.fn()
    const baseOnEscape = vi.fn()
    stack.push(Symbol('base'), baseOnEscape)
    stack.push(Symbol('top'), topOnEscape)
    const event = createKeyEvent('Escape', { isComposing: false, keyCode: 27 })

    expect(handleModalEscapeKeyDown(event, stack)).toBe(true)
    expect(topOnEscape).toHaveBeenCalledTimes(1)
    expect(baseOnEscape).not.toHaveBeenCalled()
    expect(event.preventDefault).toHaveBeenCalledTimes(1)
    expect(event.stopPropagation).toHaveBeenCalledTimes(1)
    expect(event.stopImmediatePropagation).toHaveBeenCalledTimes(1)
  })

  it('IME 変換中（isComposing: true）の Escape では onEscape と伝播抑止を呼ばない', () => {
    const stack = new ModalStack()
    const onEscape = vi.fn()
    stack.push(Symbol('modal'), onEscape)
    const event = createKeyEvent('Escape', { isComposing: true })

    expect(handleModalEscapeKeyDown(event, stack)).toBe(false)
    expect(onEscape).not.toHaveBeenCalled()
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(event.stopPropagation).not.toHaveBeenCalled()
    expect(event.stopImmediatePropagation).not.toHaveBeenCalled()
  })

  it('IME 変換中（keyCode: 229）の Escape では onEscape と伝播抑止を呼ばない', () => {
    const stack = new ModalStack()
    const onEscape = vi.fn()
    stack.push(Symbol('modal'), onEscape)
    const event = createKeyEvent('Escape', { isComposing: false, keyCode: 229 })

    expect(handleModalEscapeKeyDown(event, stack)).toBe(false)
    expect(onEscape).not.toHaveBeenCalled()
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(event.stopPropagation).not.toHaveBeenCalled()
    expect(event.stopImmediatePropagation).not.toHaveBeenCalled()
  })

  it('空スタック時や Escape 以外のキーでは既定動作を抑止しない', () => {
    const emptyStack = new ModalStack()
    const escapeEvent = createKeyEvent('Escape')
    expect(handleModalEscapeKeyDown(escapeEvent, emptyStack)).toBe(false)
    expect(escapeEvent.preventDefault).not.toHaveBeenCalled()
    expect(escapeEvent.stopPropagation).not.toHaveBeenCalled()
    expect(escapeEvent.stopImmediatePropagation).not.toHaveBeenCalled()

    const activeStack = new ModalStack()
    const onEscape = vi.fn()
    activeStack.push(Symbol('modal'), onEscape)
    const enterEvent = createKeyEvent('Enter')
    expect(handleModalEscapeKeyDown(enterEvent, activeStack)).toBe(false)
    expect(onEscape).not.toHaveBeenCalled()
    expect(enterEvent.preventDefault).not.toHaveBeenCalled()
    expect(enterEvent.stopPropagation).not.toHaveBeenCalled()
    expect(enterEvent.stopImmediatePropagation).not.toHaveBeenCalled()
  })
})
