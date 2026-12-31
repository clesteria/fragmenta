import { describe, expect, it } from 'vitest'
import {
  computeSelectPopupPosition,
  getInitialSelectOptionIndex,
  getNextSelectOptionIndex,
} from './selectFieldUtils'

const enabledOptions = (count: number) =>
  Array.from({ length: count }, () => ({ disabled: false }))

describe('getInitialSelectOptionIndex', () => {
  it('選択中が有効ならそのインデックスを返し、disabled なら先頭の有効候補へフォールバックする', () => {
    const opts = [{ disabled: true }, { disabled: false }, { disabled: true }]
    expect(getInitialSelectOptionIndex(opts, 1, 'selected')).toBe(1)
    expect(getInitialSelectOptionIndex(opts, 0, 'selected')).toBe(1)
    expect(getInitialSelectOptionIndex(opts, -1, 'first')).toBe(1)
    expect(getInitialSelectOptionIndex(opts, -1, 'last')).toBe(1)
    expect(
      getInitialSelectOptionIndex([{ disabled: true }], 0, 'selected'),
    ).toBe(-1)
  })
})

describe('getNextSelectOptionIndex', () => {
  it('候補が空または全て disabled のときは null を返す', () => {
    expect(getNextSelectOptionIndex(0, [], 'ArrowDown')).toBeNull()
    expect(getNextSelectOptionIndex(-1, [], 'Home')).toBeNull()
    expect(
      getNextSelectOptionIndex(
        0,
        [{ disabled: true }, { disabled: true }],
        'ArrowDown',
      ),
    ).toBeNull()
    expect(getNextSelectOptionIndex(0, [{ disabled: true }], 'End')).toBeNull()
  })

  it('対象外のキーでは null を返す', () => {
    expect(getNextSelectOptionIndex(1, enabledOptions(3), 'Enter')).toBeNull()
    expect(getNextSelectOptionIndex(1, enabledOptions(3), 'a')).toBeNull()
  })

  it('ArrowDown で次へ進み末尾で先頭へ循環する', () => {
    const opts = enabledOptions(3)
    expect(getNextSelectOptionIndex(-1, opts, 'ArrowDown')).toBe(0)
    expect(getNextSelectOptionIndex(0, opts, 'ArrowDown')).toBe(1)
    expect(getNextSelectOptionIndex(1, opts, 'ArrowDown')).toBe(2)
    expect(getNextSelectOptionIndex(2, opts, 'ArrowDown')).toBe(0)
  })

  it('ArrowUp で前へ戻り先頭で末尾へ循環する', () => {
    const opts = enabledOptions(3)
    expect(getNextSelectOptionIndex(-1, opts, 'ArrowUp')).toBe(2)
    expect(getNextSelectOptionIndex(0, opts, 'ArrowUp')).toBe(2)
    expect(getNextSelectOptionIndex(2, opts, 'ArrowUp')).toBe(1)
    expect(getNextSelectOptionIndex(1, opts, 'ArrowUp')).toBe(0)
  })

  it('Home / End で先頭・末尾へ移動する', () => {
    const opts = enabledOptions(5)
    expect(getNextSelectOptionIndex(2, opts, 'Home')).toBe(0)
    expect(getNextSelectOptionIndex(1, opts, 'End')).toBe(4)
  })

  it('disabled 候補をスキップして移動・循環する', () => {
    const opts = [
      { disabled: true },
      { disabled: false },
      { disabled: true },
      { disabled: false },
      { disabled: true },
    ]
    expect(getNextSelectOptionIndex(-1, opts, 'ArrowDown')).toBe(1)
    expect(getNextSelectOptionIndex(1, opts, 'ArrowDown')).toBe(3)
    expect(getNextSelectOptionIndex(3, opts, 'ArrowDown')).toBe(1)
    expect(getNextSelectOptionIndex(1, opts, 'ArrowUp')).toBe(3)
    expect(getNextSelectOptionIndex(3, opts, 'ArrowUp')).toBe(1)
    expect(getNextSelectOptionIndex(3, opts, 'Home')).toBe(1)
    expect(getNextSelectOptionIndex(1, opts, 'End')).toBe(3)
  })
})

describe('computeSelectPopupPosition', () => {
  it('下側に十分なスペースがある場合は下へ配置する', () => {
    const pos = computeSelectPopupPosition(
      { top: 100, bottom: 136, left: 40, width: 240 },
      180,
      800,
      600,
    )
    expect(pos.placement).toBe('bottom')
    expect(pos.top).toBe(140)
    expect(pos.left).toBe(40)
    expect(pos.width).toBe(240)
    expect(pos.maxHeight).toBe(452)
  })

  it('下側に収まらず上側の方が広い場合は上へ反転する', () => {
    const pos = computeSelectPopupPosition(
      { top: 500, bottom: 536, left: 40, width: 240 },
      180,
      800,
      600,
    )
    expect(pos.placement).toBe('top')
    expect(pos.top).toBe(316)
    expect(pos.left).toBe(40)
    expect(pos.width).toBe(240)
    expect(pos.maxHeight).toBe(488)
  })

  it('上へ反転しつつポップアップ高さが上側スペースを超える場合は上端パディングでクランプする', () => {
    const pos = computeSelectPopupPosition(
      { top: 200, bottom: 236, left: 40, width: 240 },
      300,
      800,
      320,
    )
    expect(pos.placement).toBe('top')
    expect(pos.top).toBe(8)
    expect(pos.maxHeight).toBe(188)
  })

  it('右端からはみ出す場合は左方向へクランプする', () => {
    const pos = computeSelectPopupPosition(
      { top: 100, bottom: 136, left: 700, width: 240 },
      120,
      800,
      600,
    )
    expect(pos.left).toBe(552)
    expect(pos.width).toBe(240)
  })

  it('トリガー幅がビューポート幅を超える場合はパディング内に収める', () => {
    const pos = computeSelectPopupPosition(
      { top: 100, bottom: 136, left: 0, width: 500 },
      120,
      360,
      600,
    )
    expect(pos.left).toBe(8)
    expect(pos.width).toBe(344)
  })
})
