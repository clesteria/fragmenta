import { describe, expect, it } from 'vitest'
import { resolveTriStateChipAriaLabel } from './triStateChipUtils'

describe('resolveTriStateChipAriaLabel', () => {
  it('3 状態それぞれで異なる aria-label を返す', () => {
    expect(resolveTriStateChipAriaLabel('none', 'Untagged')).toBe('Untagged')
    expect(resolveTriStateChipAriaLabel('include', 'Untagged')).toBe(
      'Include: Untagged',
    )
    expect(resolveTriStateChipAriaLabel('exclude', 'Untagged')).toBe(
      'Exclude: Untagged',
    )
  })
})
