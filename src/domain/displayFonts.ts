export type DisplayFontSlot = 'ui' | 'body' | 'mono'

export const DISPLAY_FONT_SLOTS: readonly DisplayFontSlot[] = [
  'ui',
  'body',
  'mono',
]

export interface DisplayFontSettings {
  ui: string | null
  body: string | null
  mono: string | null
}

export const DEFAULT_DISPLAY_FONT_SETTINGS: Readonly<DisplayFontSettings> = {
  ui: null,
  body: null,
  mono: null,
}

export const DISPLAY_FONT_CSS_VARS: Readonly<Record<DisplayFontSlot, string>> =
  {
    ui: '--app-font-ui',
    body: '--app-font-body',
    mono: '--app-font-mono',
  }

export const DISPLAY_FONT_FALLBACK_VARS: Readonly<
  Record<DisplayFontSlot, string>
> = {
  ui: 'var(--app-font-ui-default)',
  body: 'var(--app-font-ui)',
  mono: 'var(--app-font-mono-default)',
}

// ASCII 制御文字（NUL〜US、DEL）を除去するための正規表現
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/g

function createDefaultDisplayFontSettings(): DisplayFontSettings {
  return { ui: null, body: null, mono: null }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 単一のフォントファミリー名を正規化する。
 * 文字列以外・制御文字のみ・空白のみの場合は未設定（`null`）を返す。
 */
export function normalizeFontFamily(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const cleaned = value.replace(CONTROL_CHARS_RE, '').trim()
  return cleaned === '' ? null : cleaned
}

/**
 * 表示フォント設定オブジェクトを正規化し、未知キーを除去した新しいオブジェクトを返す。
 */
export function normalizeDisplayFontSettings(
  raw: unknown,
): DisplayFontSettings {
  if (!isPlainRecord(raw)) {
    return createDefaultDisplayFontSettings()
  }
  return {
    ui: normalizeFontFamily(raw.ui),
    body: normalizeFontFamily(raw.body),
    mono: normalizeFontFamily(raw.mono),
  }
}

/**
 * CSS `font-family` 用にファミリー名をシングルクォートで囲み、バックスラッシュとクォートをエスケープする。
 */
export function quoteCssFontFamily(family: string): string {
  const escaped = family.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  return `'${escaped}'`
}

/**
 * 指定区分に設定する CSS `font-family` 値を生成する。
 * 未設定（空文字・空白のみ・`null`）の場合は `null` を返す（`removeProperty` 用）。
 */
export function buildFontFamilyValue(
  slot: DisplayFontSlot,
  family: string | null | undefined,
): string | null {
  const normalized = normalizeFontFamily(family)
  if (normalized === null) return null
  return `${quoteCssFontFamily(normalized)}, ${DISPLAY_FONT_FALLBACK_VARS[slot]}`
}

/**
 * 永続化文字列（JSON）から表示フォント設定を復元する。
 * 未設定・破損 JSON・非オブジェクト・不正型の値は安全に既定値へフォールバックする。
 */
export function parseDisplayFontSettings(
  raw: string | null | undefined,
): DisplayFontSettings {
  if (typeof raw !== 'string') {
    return createDefaultDisplayFontSettings()
  }
  const trimmed = raw.trim()
  if (trimmed === '') {
    return createDefaultDisplayFontSettings()
  }
  try {
    const parsed: unknown = JSON.parse(trimmed)
    return normalizeDisplayFontSettings(parsed)
  } catch {
    return createDefaultDisplayFontSettings()
  }
}

/**
 * 表示フォント設定を正規化して JSON 文字列へシリアライズする。
 */
export function serializeDisplayFontSettings(
  settings: DisplayFontSettings,
): string {
  return JSON.stringify(normalizeDisplayFontSettings(settings))
}
