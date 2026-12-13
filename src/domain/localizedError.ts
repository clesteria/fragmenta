import { getLocalizedText, type Locale, type LocalizedText } from './i18n'

/**
 * 日英のエラーメッセージを保持するエラーの共通インターフェース。
 */
export interface LocalizedErrorLike {
  readonly localizedText: LocalizedText
}

/**
 * 日英両方のエラー文言を保持する汎用エラークラス。
 * `Error.message` には英語文言を設定し、既存ログ・テストとの後方互換を保つ。
 */
export class LocalizedError extends Error implements LocalizedErrorLike {
  readonly localizedText: LocalizedText

  constructor(text: LocalizedText, options?: ErrorOptions) {
    super(text.en, options)
    this.name = 'LocalizedError'
    this.localizedText = text
  }
}

/**
 * 任意のエラー値が `LocalizedErrorLike`（`localizedText` 保持）かどうかを判定する。
 */
export function hasLocalizedText(
  error: unknown,
): error is Error & LocalizedErrorLike {
  if (!(error instanceof Error)) return false
  const candidate = (error as Partial<LocalizedErrorLike>).localizedText
  return (
    Boolean(candidate) &&
    typeof candidate === 'object' &&
    typeof candidate?.en === 'string' &&
    typeof candidate?.ja === 'string'
  )
}

/**
 * 日英エラーを生成するヘルパー。
 */
export function createLocalizedError(
  text: LocalizedText,
  options?: ErrorOptions,
): LocalizedError {
  return new LocalizedError(text, options)
}

/**
 * ロケールに応じたエラー文言を解決する。
 * `localizedText` を持たないエラーの場合は `Error.message` または `fallback` を返す。
 */
export function resolveLocalizedErrorMessage(
  error: unknown,
  locale: Locale,
  fallback?: LocalizedText,
): string {
  if (hasLocalizedText(error)) {
    return getLocalizedText(locale, error.localizedText)
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  if (fallback) {
    return getLocalizedText(locale, fallback)
  }
  return locale === 'ja' ? 'エラーが発生しました' : 'An error occurred'
}
