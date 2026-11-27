const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

/**
 * Markdown 内のリンク・画像 URL を検証し、安全なスキーム（http / https / mailto / 相対パス）のみ許可する。
 * javascript: や data: などの危険なスキームは空文字へ無害化する。
 */
export function sanitizeMarkdownUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ''

  // 制御文字・空白を除去した上でスキームの有無を検査する
  // eslint-disable-next-line no-control-regex
  const normalizedForCheck = trimmed.replace(/[\u0000-\u001f\u007f\s]+/g, '')
  if (
    normalizedForCheck.startsWith('#') ||
    normalizedForCheck.startsWith('/') ||
    normalizedForCheck.startsWith('./') ||
    normalizedForCheck.startsWith('../')
  ) {
    return trimmed
  }

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(normalizedForCheck)
  if (!schemeMatch) {
    return trimmed
  }

  const protocol = `${schemeMatch[1].toLowerCase()}:`
  return ALLOWED_PROTOCOLS.has(protocol) ? trimmed : ''
}
