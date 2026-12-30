import { invokeTauri } from './runtime'

/**
 * 外部起動を許可する HTTP/HTTPS URL かどうかを判定する。
 */
export function isAllowedExternalHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * 外部 URL を開く。Tauri 実行時はシステムブラウザで起動し、Web 版では新規タブで開く。
 */
export async function openExternalUrl(rawUrl: string): Promise<boolean> {
  if (!isAllowedExternalHttpUrl(rawUrl)) {
    return false
  }
  const normalized = rawUrl.trim()
  if (import.meta.env.VITE_TAURI === 'true') {
    await invokeTauri<void>('open_external_url', { url: normalized })
    return true
  }
  if (typeof window !== 'undefined') {
    window.open(normalized, '_blank', 'noopener,noreferrer')
    return true
  }
  return false
}

/**
 * 外部リンクのクリックイベントを処理し、Tauri 実行時のみシステムブラウザ起動へ切り替える。
 */
export function handleExternalLinkClick(
  e: MouseEvent,
  href: string,
  options?: { stopPropagation?: boolean },
): void {
  if (options?.stopPropagation) {
    e.stopPropagation()
  }
  if (import.meta.env.VITE_TAURI === 'true') {
    e.preventDefault()
    void openExternalUrl(href)
  }
}
