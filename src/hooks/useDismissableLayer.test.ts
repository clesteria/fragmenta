import { describe, expect, it, vi } from 'vitest'
import { handleDismissableEscapeKeyDown } from './useDismissableLayer'

function createKeyEvent(key: string) {
  return {
    key,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    stopImmediatePropagation: vi.fn(),
  }
}

describe('handleDismissableEscapeKeyDown', () => {
  it('Escape 押下時に onDismiss を実行し preventDefault と伝播抑止を行う', () => {
    const onDismiss = vi.fn()
    const event = createKeyEvent('Escape')

    expect(handleDismissableEscapeKeyDown(event, onDismiss)).toBe(true)
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(event.preventDefault).toHaveBeenCalledTimes(1)
    expect(event.stopPropagation).toHaveBeenCalledTimes(1)
    expect(event.stopImmediatePropagation).toHaveBeenCalledTimes(1)
  })

  it('Escape 以外のキーでは onDismiss を呼ばず既定動作も抑止しない', () => {
    const onDismiss = vi.fn()
    const event = createKeyEvent('Enter')

    expect(handleDismissableEscapeKeyDown(event, onDismiss)).toBe(false)
    expect(onDismiss).not.toHaveBeenCalled()
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(event.stopPropagation).not.toHaveBeenCalled()
    expect(event.stopImmediatePropagation).not.toHaveBeenCalled()
  })
})
