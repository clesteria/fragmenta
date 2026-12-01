import type { NoteSortBy } from '../types'

/**
 * 日付表示フラグ有効かつフォーマット未指定時の標準フォーマット。
 */
export const DEFAULT_NOTE_DATE_FORMAT = '%Y/%m/%d(%a)'

const WEEKDAYS_SHORT_JA = ['日', '月', '火', '水', '木', '金', '土'] as const
const WEEKDAYS_LONG_JA = [
  '日曜日',
  '月曜日',
  '火曜日',
  '水曜日',
  '木曜日',
  '金曜日',
  '土曜日',
] as const

const VALID_SORT_BY_VALUES: ReadonlySet<NoteSortBy> = new Set([
  'updated_at_desc',
  'updated_at_asc',
  'created_at_desc',
  'created_at_asc',
  'custom',
])

/**
 * ビルド時環境変数（VITE_SHOW_NOTE_DATE）から日付表示フラグを解決する。
 */
export function resolveShowNoteDate(rawValue?: string): boolean {
  return rawValue?.trim().toLowerCase() === 'true'
}

/**
 * ビルド時環境変数（VITE_NOTE_DATE_FORMAT）から日付フォーマット文字列を解決する。
 */
export function resolveNoteDateFormat(rawValue?: string): string {
  const trimmed = rawValue?.trim()
  return trimmed ? trimmed : DEFAULT_NOTE_DATE_FORMAT
}

/**
 * ビルド時環境変数（VITE_READONLY_SORT_BY）からリードオンリー時の標準ソート順を解決する。
 * 不正値または未指定時は `'custom'` にフォールバックする。
 */
export function resolveReadOnlySortBy(rawValue?: string): NoteSortBy {
  const trimmed = rawValue?.trim() as NoteSortBy | undefined
  if (trimmed && VALID_SORT_BY_VALUES.has(trimmed)) {
    return trimmed
  }
  return 'custom'
}

/**
 * ISO 日時文字列を `date` コマンド仕様のフォーマット文字列に従って整形する。
 * 曜日（`%a` / `%A`）は日本語（`ja-JP` ロケール相当）で出力し、無効な日時は空文字を返す。
 */
export function formatNoteDate(
  isoString: string,
  format: string = DEFAULT_NOTE_DATE_FORMAT,
): string {
  const timestamp = Date.parse(isoString)
  if (Number.isNaN(timestamp)) return ''

  const date = new Date(timestamp)
  const effectiveFormat = format.trim() ? format : DEFAULT_NOTE_DATE_FORMAT

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const dayPaddedSpace = String(date.getDate()).padStart(2, ' ')
  const dayUnpadded = String(date.getDate())
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  const weekdayIndex = date.getDay()

  return effectiveFormat.replace(/%(%|-d|[YymdeHMSaAFTR])/g, (match, token) => {
    switch (token) {
      case '%':
        return '%'
      case 'Y':
        return String(year).padStart(4, '0')
      case 'y':
        return String(year % 100).padStart(2, '0')
      case 'm':
        return month
      case 'd':
        return day
      case '-d':
        return dayUnpadded
      case 'e':
        return dayPaddedSpace
      case 'H':
        return hours
      case 'M':
        return minutes
      case 'S':
        return seconds
      case 'a':
        return WEEKDAYS_SHORT_JA[weekdayIndex] ?? ''
      case 'A':
        return WEEKDAYS_LONG_JA[weekdayIndex] ?? ''
      case 'F':
        return `${String(year).padStart(4, '0')}-${month}-${day}`
      case 'T':
        return `${hours}:${minutes}:${seconds}`
      case 'R':
        return `${hours}:${minutes}`
      default:
        return match
    }
  })
}
