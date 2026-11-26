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
      title: '画面の読み込みに失敗しました',
      description:
        'アプリが更新されたか、一時的な通信エラーにより必要なファイルを読み込めませんでした。ページを再読み込みしてください。',
      detail,
    }
  }

  return {
    isChunkError: false,
    title: '予期しないエラーが発生しました',
    description:
      '表示中にエラーが発生したため画面を停止しました。ページを再読み込みして復旧を試してください。',
    detail,
  }
}
