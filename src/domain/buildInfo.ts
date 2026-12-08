/**
 * Git リモート URL（SSH / HTTPS / 認証情報付き）から、
 * 認証情報を除去した安全な HTTPS リポジトリ URL を生成する。
 */
export function normalizeRepositoryUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ''

  // SCP 形式の SSH URL (例: git@gitlab.com:owner/repo.git)
  const scpMatch = /^[^@]+@([^:]+):(.+)$/.exec(trimmed)
  if (scpMatch) {
    const host = scpMatch[1]
    const path = scpMatch[2].replace(/\.git$/i, '').replace(/^\/+/, '')
    return path ? `https://${host}/${path}` : ''
  }

  try {
    const parsed = new URL(trimmed)
    if (
      parsed.protocol !== 'https:' &&
      parsed.protocol !== 'http:' &&
      parsed.protocol !== 'ssh:'
    ) {
      return ''
    }
    const protocol = parsed.protocol === 'ssh:' ? 'https:' : parsed.protocol
    const cleanPath = parsed.pathname.replace(/\.git$/i, '').replace(/\/+$/, '')
    return `${protocol}//${parsed.host}${cleanPath}`
  } catch {
    return ''
  }
}

/**
 * リポジトリ URL とフルコミットハッシュから、コミット詳細ページ URL を生成する。
 * GitHub の場合は `/commit/<hash>`、GitLab 等それ以外は `/-/commit/<hash>` を返す。
 * いずれかが無効な場合は null を返す。
 */
export function buildCommitUrl(
  repoUrl: string,
  commitHash: string,
): string | null {
  const normalizedRepo = repoUrl.trim().replace(/\/+$/, '')
  const hash = commitHash.trim()
  if (!normalizedRepo || !hash || hash === 'unknown') {
    return null
  }
  const encodedHash = encodeURIComponent(hash)
  try {
    const { hostname } = new URL(normalizedRepo)
    if (hostname === 'github.com' || hostname.endsWith('.github.com')) {
      return `${normalizedRepo}/commit/${encodedHash}`
    }
  } catch {
    // URL パース不可時は既定のパス形式へフォールバック
  }
  return `${normalizedRepo}/-/commit/${encodedHash}`
}
