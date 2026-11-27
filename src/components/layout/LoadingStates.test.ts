import { describe, expect, it } from 'vitest'
import { shouldShowNotesLoading } from './loadingStateUtils'

describe('shouldShowNotesLoading', () => {
  it('初期読込中（isLoading=true）は常に true を返す', () => {
    expect(shouldShowNotesLoading(true, false, false, 0)).toBe(true)
    expect(shouldShowNotesLoading(true, true, true, 10)).toBe(true)
  })

  it('キャッシュが0件かつ同期中またはワークスペース取得中のときは true を返す', () => {
    expect(shouldShowNotesLoading(false, true, false, 0)).toBe(true)
    expect(shouldShowNotesLoading(false, false, true, 0)).toBe(true)
    expect(shouldShowNotesLoading(false, true, true, 0)).toBe(true)
  })

  it('キャッシュが1件以上ある場合は同期中・ワークスペース取得中でも false を返す', () => {
    expect(shouldShowNotesLoading(false, true, false, 5)).toBe(false)
    expect(shouldShowNotesLoading(false, false, true, 5)).toBe(false)
  })

  it('読込・同期・ワークスペース取得が完了している場合は件数に関わらず false を返す', () => {
    expect(shouldShowNotesLoading(false, false, false, 0)).toBe(false)
    expect(shouldShowNotesLoading(false, false, false, 5)).toBe(false)
  })
})
