import { describe, expect, it } from 'vitest'
import {
  DEFAULT_NOTE_DATE_FORMAT,
  formatNoteDate,
  resolveNoteDateFormat,
  resolveReadOnlySortBy,
  resolveShowNoteDate,
} from './noteDate'

describe('resolveShowNoteDate', () => {
  it('true（大小文字・前後空白無視）のときのみ true を返す', () => {
    expect(resolveShowNoteDate('true')).toBe(true)
    expect(resolveShowNoteDate(' TRUE ')).toBe(true)
    expect(resolveShowNoteDate('false')).toBe(false)
    expect(resolveShowNoteDate('')).toBe(false)
    expect(resolveShowNoteDate(undefined)).toBe(false)
  })
})

describe('resolveNoteDateFormat', () => {
  it('未指定・空文字時はデフォルトフォーマットを返し、指定時はトリムして返す', () => {
    expect(resolveNoteDateFormat(undefined)).toBe(DEFAULT_NOTE_DATE_FORMAT)
    expect(resolveNoteDateFormat('   ')).toBe(DEFAULT_NOTE_DATE_FORMAT)
    expect(resolveNoteDateFormat(' %Y-%m-%d ')).toBe('%Y-%m-%d')
  })
})

describe('resolveReadOnlySortBy', () => {
  it('有効な NoteSortBy をそのまま返し、無効値・未指定時は custom にフォールバックする', () => {
    expect(resolveReadOnlySortBy('created_at_desc')).toBe('created_at_desc')
    expect(resolveReadOnlySortBy(' updated_at_asc ')).toBe('updated_at_asc')
    expect(resolveReadOnlySortBy('invalid_sort')).toBe('custom')
    expect(resolveReadOnlySortBy(undefined)).toBe('custom')
  })
})

describe('formatNoteDate', () => {
  it('デフォルトフォーマット（%Y/%m/%d(%a)）でローカル日時と日本語曜日を整形する', () => {
    const sample = new Date(2026, 10, 21, 9, 5, 3).toISOString() // 2026-11-21 (土)
    expect(formatNoteDate(sample)).toBe('2026/11/21(土)')
  })

  it('date コマンド仕様の各種指定子とエスケープ（%%）を解釈する', () => {
    const sample = new Date(2026, 0, 5, 14, 7, 9).toISOString() // 2026-01-05 (月)
    expect(
      formatNoteDate(sample, '%Y-%m-%d (%A) %H:%M:%S %y/%-d %%Y'),
    ).toBe('2026-01-05 (月曜日) 14:07:09 26/5 %Y')
    expect(formatNoteDate(sample, '%F %R %T')).toBe(
      '2026-01-05 14:07 14:07:09',
    )
  })

  it('不正な日時文字列に対しては空文字を返す', () => {
    expect(formatNoteDate('not-a-date')).toBe('')
    expect(formatNoteDate('')).toBe('')
  })
})
