export const DEFAULT_APP_TITLE = 'fragmenta'
export const DEFAULT_FAVICON_URL = './favicon.svg'
export const DEMO_TITLE_PREFIX = '[DEMO] '

/**
 * デモビルド判定フラグ文字列を真偽値に解決する（厳密に `'true'` のときのみ有効）
 */
export function isDemoBuildFlag(rawValue?: string): boolean {
  return rawValue === 'true'
}

/**
 * HTML 文字列の特殊文字をエスケープする
 */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * アプリタイトルを解決する（未設定・空白のみの場合は既定値を返す）
 * デモビルド時は先頭に `[DEMO] ` を付与する（既に `[DEMO]` で始まる場合は重複付与しない）
 */
export function resolveAppTitle(rawTitle?: string, isDemo = false): string {
  const trimmed = rawTitle?.trim()
  const baseTitle = trimmed ? trimmed : DEFAULT_APP_TITLE
  if (!isDemo) return baseTitle
  if (/^\[DEMO\]/i.test(baseTitle)) return baseTitle
  return `${DEMO_TITLE_PREFIX}${baseTitle}`
}

/**
 * favicon の href を解決する（未設定・空白のみの場合は標準 SVG を返す）
 */
export function resolveFaviconHref(rawUrl?: string): string {
  const trimmed = rawUrl?.trim()
  return trimmed ? trimmed : DEFAULT_FAVICON_URL
}

/**
 * `<link rel="icon">` タグ用の属性オブジェクトを生成する
 */
export function buildFaviconAttrs(href: string): Record<string, string> {
  const pathWithoutQuery = href.split(/[?#]/, 1)[0].toLowerCase()
  const isSvg =
    pathWithoutQuery.endsWith('.svg') ||
    href.trim().toLowerCase().startsWith('data:image/svg+xml')

  return isSvg
    ? { rel: 'icon', type: 'image/svg+xml', href }
    : { rel: 'icon', href }
}

/**
 * HTML 内の `<title>...</title>` を指定タイトルで置き換える
 */
export function replaceTitleTag(html: string, title: string): string {
  const escapedTitle = escapeHtml(title)
  return html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapedTitle}</title>`,
  )
}
