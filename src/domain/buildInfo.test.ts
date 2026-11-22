import { describe, expect, it } from 'vitest'
import { formatBuildInfoLabel, formatBuildTimestamp } from './buildInfo'

describe('buildInfo', () => {
  it('ISO 8601 文字列をローカル時刻の YYYY-MM-DD HH:mm 形式に整形する', () => {
    const iso = '2026-11-22T00:00:00.000Z'
    const formatted = formatBuildTimestamp(iso)
    expect(formatted).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)
  })

  it('不正な日時文字列の場合はそのまま（空文字時は unknown）を返す', () => {
    expect(formatBuildTimestamp('invalid-date')).toBe('invalid-date')
    expect(formatBuildTimestamp('')).toBe('unknown')
  })

  it('Build: <hash> (<timestamp>) 形式の表示文字列を生成する', () => {
    const label = formatBuildInfoLabel('a1b2c3d', '2026-11-22T00:00:00.000Z')
    expect(label).toMatch(/^Build: a1b2c3d \(\d{4}-\d{2}-\d{2} \d{2}:\d{2}\)$/)
  })
})
