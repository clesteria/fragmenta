import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FOCUS_NOTE_DATE_FORMAT,
  DEFAULT_NOTE_DATE_FORMAT,
  formatNoteDate,
  isValidNoteSortBy,
  normalizeWorkspaceDisplayPreferences,
  resolveFocusNoteDateFormat,
  resolveNoteDateFormat,
  resolveReadOnlySortBy,
  resolveShowNoteDate,
  resolveWorkspaceDisplayPreferences,
  validateNoteDateFormat,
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

describe('resolveFocusNoteDateFormat', () => {
  it('未指定・空文字時は時分秒付きのデフォルトフォーマットを返し、指定時はトリムして返す', () => {
    expect(resolveFocusNoteDateFormat(undefined)).toBe(
      DEFAULT_FOCUS_NOTE_DATE_FORMAT,
    )
    expect(resolveFocusNoteDateFormat('   ')).toBe(
      DEFAULT_FOCUS_NOTE_DATE_FORMAT,
    )
    expect(resolveFocusNoteDateFormat(' %F %T ')).toBe('%F %T')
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
    expect(formatNoteDate(sample, '%Y-%m-%d (%A) %H:%M:%S %y/%-d %%Y')).toBe(
      '2026-01-05 (月曜日) 14:07:09 26/5 %Y',
    )
    expect(formatNoteDate(sample, '%F %R %T')).toBe('2026-01-05 14:07 14:07:09')
  })

  it('不正な日時文字列に対しては空文字を返す', () => {
    expect(formatNoteDate('not-a-date')).toBe('')
    expect(formatNoteDate('')).toBe('')
  })
})

describe('validateNoteDateFormat', () => {
  it('有効なフォーマット指定を許容し、不正な指定子・空欄を拒否する', () => {
    expect(validateNoteDateFormat('%Y/%m/%d(%a)')).toBeNull()
    expect(validateNoteDateFormat('%F %R %%')).toBeNull()
    expect(validateNoteDateFormat('   ')).not.toBeNull()
    expect(validateNoteDateFormat('%Z')).not.toBeNull()
    expect(validateNoteDateFormat('%Y-%')).not.toBeNull()
    expect(validateNoteDateFormat('plain text %%')).not.toBeNull()
  })
})

describe('isValidNoteSortBy / normalizeWorkspaceDisplayPreferences / resolveWorkspaceDisplayPreferences', () => {
  it('isValidNoteSortBy は有効なソート種別のみ true を返す', () => {
    expect(isValidNoteSortBy('created_at_desc')).toBe(true)
    expect(isValidNoteSortBy('custom')).toBe(true)
    expect(isValidNoteSortBy('unknown')).toBe(false)
    expect(isValidNoteSortBy(null)).toBe(false)
  })

  it('normalizeWorkspaceDisplayPreferences は有効値のみ残し不正値を除去する', () => {
    expect(
      normalizeWorkspaceDisplayPreferences({
        showNoteDate: true,
        noteDateFormat: ' %F %R ',
        focusNoteDateFormat: ' %F %T ',
        readOnlySortBy: 'created_at_desc',
      }),
    ).toEqual({
      showNoteDate: true,
      noteDateFormat: '%F %R',
      focusNoteDateFormat: '%F %T',
      readOnlySortBy: 'created_at_desc',
    })

    expect(
      normalizeWorkspaceDisplayPreferences({
        showNoteDate: 'true' as unknown as boolean,
        noteDateFormat: '%Z',
        focusNoteDateFormat: '%Z',
        readOnlySortBy: 'invalid' as never,
      }),
    ).toEqual({})
  })

  it('resolveWorkspaceDisplayPreferences はワークスペース設定を優先し未指定時に VITE_* 既定値へフォールバックする', () => {
    const env = {
      showNoteDate: 'true',
      noteDateFormat: '%Y-%m-%d',
      focusNoteDateFormat: '%Y-%m-%d %H:%M',
      readOnlySortBy: 'created_at_desc',
    }

    expect(resolveWorkspaceDisplayPreferences(undefined, env)).toEqual({
      showNoteDate: true,
      noteDateFormat: '%Y-%m-%d',
      focusNoteDateFormat: '%Y-%m-%d %H:%M',
      readOnlySortBy: 'created_at_desc',
    })

    expect(
      resolveWorkspaceDisplayPreferences(
        {
          showNoteDate: false,
          noteDateFormat: '%m/%d',
          focusNoteDateFormat: '%m/%d %H:%M:%S',
          readOnlySortBy: 'updated_at_asc',
        },
        env,
      ),
    ).toEqual({
      showNoteDate: false,
      noteDateFormat: '%m/%d',
      focusNoteDateFormat: '%m/%d %H:%M:%S',
      readOnlySortBy: 'updated_at_asc',
    })

    expect(
      resolveWorkspaceDisplayPreferences({ noteDateFormat: '%m/%d' }),
    ).toEqual({
      showNoteDate: false,
      noteDateFormat: '%m/%d',
      focusNoteDateFormat: DEFAULT_FOCUS_NOTE_DATE_FORMAT,
      readOnlySortBy: 'custom',
    })
  })
})
