export interface BoundaryErrorSummary {
  isChunkError: boolean
  title: string
  description: string
  detail: string
}

const CHUNK_ERROR_PATTERNS = [
  /ChunkLoadError/i,
  /Loading chunk [\w-]+ failed/i,
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
]

/**
 * 遅延ロードチャンクの読み込み失敗（デプロイ直後のハッシュ不整合等）かを判定する
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false
  const name = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message : String(error)
  const combined = `${name} ${message}`
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(combined))
}

/**
 * ErrorBoundary で表示するエラー概要と折りたたみ詳細を整形する
 */
export function formatBoundaryError(error: unknown): BoundaryErrorSummary {
  const isChunkError = isChunkLoadError(error)

  const detail =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'string' && error.trim()
        ? error.trim()
        : 'Unknown runtime error'

  if (isChunkError) {
    return {
      isChunkError: true,
      title: 'Failed to load view',
      description:
        'The application may have been updated or a temporary network error prevented loading required files. Please reload the page.',
      detail,
    }
  }

  return {
    isChunkError: false,
    title: 'An unexpected error occurred',
    description:
      'Rendering stopped due to an error. Please reload the page to try recovering.',
    detail,
  }
}
