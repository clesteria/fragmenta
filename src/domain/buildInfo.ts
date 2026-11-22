/**
 * ISO 8601 タイムスタンプ文字列をシステムのローカルタイムゾーンで
 * `YYYY-MM-DD HH:mm` 形式に整形する。
 */
export function formatBuildTimestamp(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) {
    return isoString || 'unknown'
  }

  const pad = (n: number) => String(n).padStart(2, '0')
  const year = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day = pad(date.getDate())
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  return `${year}-${month}-${day} ${hours}:${minutes}`
}

/**
 * 画面表示・クリップボードコピー用のビルド情報文字列を組み立てる。
 */
export function formatBuildInfoLabel(
  commitHash: string,
  isoTimestamp: string,
): string {
  const hash = commitHash.trim() || 'unknown'
  const formattedTime = formatBuildTimestamp(isoTimestamp)
  return `Build: ${hash} (${formattedTime})`
}
