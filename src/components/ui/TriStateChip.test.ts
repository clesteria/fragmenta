import { describe, expect, it } from 'vitest'
import { resolveTriStateChipAriaLabel } from './triStateChipUtils'

describe('resolveTriStateChipAriaLabel', () => {
  it('3 状態それぞれで異なる aria-label を返す', () => {
    expect(resolveTriStateChipAriaLabel('none', '未分類')).toBe('未分類')
    expect(resolveTriStateChipAriaLabel('include', '未分類')).toBe(
      'Include: 未分類',
    )
    expect(resolveTriStateChipAriaLabel('exclude', '未分類')).toBe(
      'Exclude: 未分類',
    )
  })
})
