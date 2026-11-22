import { describe, expect, it } from 'vitest'
import {
  movePinnedTagOrder,
  normalizeTagConfigs,
  removeTagConfigs,
  setTagsPinned,
} from './tagConfig'

describe('tagConfig ドメインロジック', () => {
  it('normalizeTagConfigs は未ピン留め・重複・不正エントリを除去し sort_order を連番に正規化する', () => {
    const result = normalizeTagConfigs([
      { name: 'B', is_pinned: true, sort_order: 10 },
      { name: 'A', is_pinned: true, sort_order: 2 },
      { name: 'a', is_pinned: true, sort_order: 99 },
      { name: 'Unpinned', is_pinned: false, sort_order: 0 },
      { name: '   ', is_pinned: true, sort_order: 1 },
      null,
    ])

    expect(result).toEqual([
      { name: 'A', is_pinned: true, sort_order: 0 },
      { name: 'B', is_pinned: true, sort_order: 1 },
    ])
  })

  it('setTagsPinned で複数タグのピン留めと解除・連番再採番ができる', () => {
    const pinned = setTagsPinned([], ['設計', 'TODO'], true)
    expect(pinned).toEqual([
      { name: '設計', is_pinned: true, sort_order: 0 },
      { name: 'TODO', is_pinned: true, sort_order: 1 },
    ])

    const unpinned = setTagsPinned(pinned, ['設計'], false)
    expect(unpinned).toEqual([
      { name: 'TODO', is_pinned: true, sort_order: 0 },
    ])
  })

  it('movePinnedTagOrder でピン留めタグの順序を上下に入れ替えられる', () => {
    const base = setTagsPinned([], ['A', 'B', 'C'], true)
    const movedUp = movePinnedTagOrder(base, 'C', 'up')
    expect(movedUp.map((c) => c.name)).toEqual(['A', 'C', 'B'])
    expect(movedUp.map((c) => c.sort_order)).toEqual([0, 1, 2])

    const movedDown = movePinnedTagOrder(movedUp, 'A', 'down')
    expect(movedDown.map((c) => c.name)).toEqual(['C', 'A', 'B'])
  })

  it('removeTagConfigs で削除されたタグを除外する', () => {
    const base = setTagsPinned([], ['帝国', '設計'], true)
    expect(removeTagConfigs(base, ['帝国'])).toEqual([
      { name: '設計', is_pinned: true, sort_order: 0 },
    ])
  })
})
