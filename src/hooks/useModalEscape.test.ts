import { describe, expect, it, vi } from 'vitest'
import { ModalStack } from './modalStack'
import { handleModalEscapeKeyDown } from './useModalEscape'

function createKeyEvent(key: string) {
  return {
    key,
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

  it('空スタック時や Escape 以外のキーでは既定動作を抑止しない', () => {
    const emptyStack = new ModalStack()
    const escapeEvent = createKeyEvent('Escape')
    expect(handleModalEscapeKeyDown(escapeEvent, emptyStack)).toBe(false)
    expect(escapeEvent.preventDefault).not.toHaveBeenCalled()

    const activeStack = new ModalStack()
    const onEscape = vi.fn()
    activeStack.push(Symbol('modal'), onEscape)
    const enterEvent = createKeyEvent('Enter')
    expect(handleModalEscapeKeyDown(enterEvent, activeStack)).toBe(false)
    expect(onEscape).not.toHaveBeenCalled()
    expect(enterEvent.preventDefault).not.toHaveBeenCalled()
  })
})
