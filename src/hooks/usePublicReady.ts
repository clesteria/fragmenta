import { useEffect, useState } from 'react'
import {
  canUsePublicSharingTarget,
  createRemoteStorageProvider,
  getByosSnapshotKey,
  GitLabStorageProvider,
  type ByosConfig,
} from '../byos'

const gitlabPublicCache = new Map<string, boolean>()

/**
 * テスト用に GitLab 公開判定のセッションキャッシュを初期化する。
 */
export function resetPublicReadyCacheForTest(): void {
  gitlabPublicCache.clear()
}

export interface UsePublicReadyOptions {
  byosConfig: ByosConfig
  getValidToken: () => Promise<string | null>
  isAuthenticated: boolean
}

/**
 * 現在の接続先がパーマリンク共有可能な公開状態（公開 Ready）かを判定する。
 * GitLab の visibility === 'public' 判定結果はセッション中メモリにキャッシュする。
 */
export function usePublicReady({
  byosConfig,
  getValidToken,
  isAuthenticated,
}: UsePublicReadyOptions): boolean {
  const isTargetEligible = canUsePublicSharingTarget(byosConfig)
  const cacheKey = getByosSnapshotKey(byosConfig, '')

  const [resolvedGitLabPublic, setResolvedGitLabPublic] = useState<{
    key: string
    isPublic: boolean
  } | null>(() => {
    if (!isTargetEligible || byosConfig.provider !== 'gitlab') return null
    const cached = gitlabPublicCache.get(cacheKey)
    return cached === undefined ? null : { key: cacheKey, isPublic: cached }
  })

  useEffect(() => {
    if (!isTargetEligible || byosConfig.provider !== 'gitlab') {
      return
    }
    const cached = gitlabPublicCache.get(cacheKey)
    if (cached !== undefined) {
      setResolvedGitLabPublic({ key: cacheKey, isPublic: cached })
      return
    }

    let active = true
    const checkVisibility = async () => {
      const provider = createRemoteStorageProvider(byosConfig)
      if (!(provider instanceof GitLabStorageProvider)) {
        if (active) setResolvedGitLabPublic({ key: cacheKey, isPublic: false })
        return
      }
      const token = isAuthenticated
        ? await getValidToken().catch(() => null)
        : null
      const isPublic = await provider.isPublicProject(token)
      gitlabPublicCache.set(cacheKey, isPublic)
      if (active) {
        setResolvedGitLabPublic({ key: cacheKey, isPublic })
      }
    }
    void checkVisibility()
    return () => {
      active = false
    }
  }, [byosConfig, cacheKey, getValidToken, isAuthenticated, isTargetEligible])

  if (!isTargetEligible) return false
  if (byosConfig.provider === 's3') return true
  if (resolvedGitLabPublic && resolvedGitLabPublic.key === cacheKey) {
    return resolvedGitLabPublic.isPublic
  }
  return gitlabPublicCache.get(cacheKey) ?? false
}
