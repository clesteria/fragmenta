import type { NoteSortBy, WorkspaceMeta } from '../types'
import { getLocalizedText, type Locale } from './i18n'

/**
 * 日付表示フラグ有効かつフォーマット未指定時の標準フォーマット。
 */
export const DEFAULT_NOTE_DATE_FORMAT = '%Y/%m/%d(%a)'

/**
 * フォーカスビューの日付フォーマット未指定時の標準フォーマット。
 */
export const DEFAULT_FOCUS_NOTE_DATE_FORMAT = '%Y/%m/%d(%a) %H:%M:%S'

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
 * ビルド時環境変数（VITE_FOCUS_NOTE_DATE_FORMAT）からフォーカスビュー用の日付フォーマット文字列を解決する。
 */
export function resolveFocusNoteDateFormat(rawValue?: string): string {
  const trimmed = rawValue?.trim()
  return trimmed ? trimmed : DEFAULT_FOCUS_NOTE_DATE_FORMAT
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
 * 値が有効な NoteSortBy かどうかを判定する型ガード。
 */
export function isValidNoteSortBy(value: unknown): value is NoteSortBy {
  return (
    typeof value === 'string' && VALID_SORT_BY_VALUES.has(value as NoteSortBy)
  )
}

const VALID_DATE_FORMAT_TOKEN = /^%(%|-d|[YymdeHMSaAFTR])/

/**
 * 日付フォーマット文字列を検証し、不正な場合はエラーメッセージを返す。問題なければ null。
 */
export function validateNoteDateFormat(
  format: string,
  locale: Locale = 'en',
): string | null {
  const trimmed = format.trim()
  if (!trimmed) {
    return getLocalizedText(locale, {
      en: 'Please enter a date format',
      ja: '日付フォーマットを入力してください',
    })
  }

  let hasDateToken = false
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] !== '%') continue
    const match = VALID_DATE_FORMAT_TOKEN.exec(trimmed.slice(i))
    if (!match) {
      return getLocalizedText(locale, {
        en: 'Contains unsupported format specifiers (supported: %Y, %y, %m, %d, %-d, %e, %H, %M, %S, %a, %A, %F, %T, %R, %%)',
        ja: 'サポートされていない書式指定子が含まれています（使用可能: %Y, %y, %m, %d, %-d, %e, %H, %M, %S, %a, %A, %F, %T, %R, %%）',
      })
    }
    if (match[1] !== '%') {
      hasDateToken = true
    }
    i += match[0].length - 1
  }

  if (!hasDateToken) {
    return getLocalizedText(locale, {
      en: 'Include at least one date or time format specifier (such as %Y, %m, %d)',
      ja: '日付・時刻の書式指定子（%Y, %m, %d など）を 1 つ以上含めてください',
    })
  }

  return null
}

export type WorkspaceDisplayPreferences = Pick<
  WorkspaceMeta,
  'showNoteDate' | 'noteDateFormat' | 'focusNoteDateFormat' | 'readOnlySortBy'
>

export interface ResolvedWorkspaceDisplayPreferences {
  showNoteDate: boolean
  noteDateFormat: string
  focusNoteDateFormat: string
  readOnlySortBy: NoteSortBy
}

function normalizeValidatedDateFormat(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (!trimmed || validateNoteDateFormat(trimmed) !== null) return undefined
  return trimmed
}

/**
 * ワークスペースメタデータ内の表示・ソート設定を正規化する。
 * 未指定または不正値（無効なフォーマットやソート種別）は undefined として除去する。
 */
export function normalizeWorkspaceDisplayPreferences(
  raw: Partial<WorkspaceDisplayPreferences>,
): WorkspaceDisplayPreferences {
  const result: WorkspaceDisplayPreferences = {}

  if (typeof raw.showNoteDate === 'boolean') {
    result.showNoteDate = raw.showNoteDate
  }

  const noteDateFormat = normalizeValidatedDateFormat(raw.noteDateFormat)
  if (noteDateFormat !== undefined) {
    result.noteDateFormat = noteDateFormat
  }

  const focusNoteDateFormat = normalizeValidatedDateFormat(
    raw.focusNoteDateFormat,
  )
  if (focusNoteDateFormat !== undefined) {
    result.focusNoteDateFormat = focusNoteDateFormat
  }

  if (isValidNoteSortBy(raw.readOnlySortBy)) {
    result.readOnlySortBy = raw.readOnlySortBy
  }

  return result
}

/**
 * ワークスペース個別の表示・ソート設定と環境変数既定値（VITE_*）をマージして解決する。
 */
export function resolveWorkspaceDisplayPreferences(
  workspace: Partial<WorkspaceDisplayPreferences> | null | undefined,
  env?: {
    showNoteDate?: string
    noteDateFormat?: string
    focusNoteDateFormat?: string
    readOnlySortBy?: string
  },
): ResolvedWorkspaceDisplayPreferences {
  const normalized = workspace
    ? normalizeWorkspaceDisplayPreferences(workspace)
    : {}

  return {
    showNoteDate:
      normalized.showNoteDate !== undefined
        ? normalized.showNoteDate
        : resolveShowNoteDate(env?.showNoteDate),
    noteDateFormat:
      normalized.noteDateFormat !== undefined
        ? normalized.noteDateFormat
        : resolveNoteDateFormat(env?.noteDateFormat),
    focusNoteDateFormat:
      normalized.focusNoteDateFormat !== undefined
        ? normalized.focusNoteDateFormat
        : resolveFocusNoteDateFormat(env?.focusNoteDateFormat),
    readOnlySortBy:
      normalized.readOnlySortBy !== undefined
        ? normalized.readOnlySortBy
        : resolveReadOnlySortBy(env?.readOnlySortBy),
  }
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
