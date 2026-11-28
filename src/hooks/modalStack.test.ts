import { describe, expect, it, vi } from 'vitest'
import { ModalStack } from './modalStack'

describe('ModalStack', () => {
  it('二重モーダル時に最前面のハンドラのみが実行される', () => {
    const stack = new ModalStack()
    const parentId = Symbol('parent')
    const childId = Symbol('child')
    const onParentEscape = vi.fn()
    const onChildEscape = vi.fn()

    stack.push(parentId, onParentEscape)
    stack.push(childId, onChildEscape)

    expect(stack.isTop(parentId)).toBe(false)
    expect(stack.isTop(childId)).toBe(true)

    expect(stack.triggerTopEscape()).toBe(true)
    expect(onChildEscape).toHaveBeenCalledTimes(1)
    expect(onParentEscape).not.toHaveBeenCalled()
  })

  it('最前面モーダルを削除すると背面モーダルが最前面に戻る', () => {
    const stack = new ModalStack()
    const parentId = Symbol('parent')
    const childId = Symbol('child')
    const onParentEscape = vi.fn()
    const onChildEscape = vi.fn()

    stack.push(parentId, onParentEscape)
    stack.push(childId, onChildEscape)
    stack.remove(childId)

    expect(stack.isTop(parentId)).toBe(true)
    expect(stack.triggerTopEscape()).toBe(true)
    expect(onParentEscape).toHaveBeenCalledTimes(1)
    expect(onChildEscape).not.toHaveBeenCalled()
  })

  it('空スタック時は false を返しハンドラを実行しない', () => {
    const stack = new ModalStack()
    expect(stack.size()).toBe(0)
    expect(stack.triggerTopEscape()).toBe(false)
  })

  it('ハンドラ更新後も重複登録せず最前面判定を維持する', () => {
    const stack = new ModalStack()
    const id = Symbol('modal')
    const firstHandler = vi.fn()
    const secondHandler = vi.fn()

    stack.push(id, firstHandler)
    stack.updateHandler(id, secondHandler)

    expect(stack.size()).toBe(1)
    stack.triggerTopEscape()
    expect(firstHandler).not.toHaveBeenCalled()
    expect(secondHandler).toHaveBeenCalledTimes(1)
  })
})
