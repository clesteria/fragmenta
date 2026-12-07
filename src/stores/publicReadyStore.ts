import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  type Accessor,
} from 'solid-js'
import {
  canUsePublicSharingTarget,
  createRemoteStorageProvider,
  getByosSnapshotKey,
  GitLabStorageProvider,
  type ByosConfig,
} from '../byos'

const gitlabPublicCache = new Map<string, boolean>()

export function resetPublicReadyCacheForTest(): void {
  gitlabPublicCache.clear()
}

export interface CreatePublicReadyStoreOptions {
  byosConfig: Accessor<ByosConfig>
  getValidToken: () => Promise<string | null>
  isAuthenticated: Accessor<boolean>
}

/**
 * 現在の接続先がパーマリンク共有可能な公開状態（公開 Ready）かを判定する。
 */
export function createPublicReadyMemo(
  options: CreatePublicReadyStoreOptions,
): Accessor<boolean> {
  const isTargetEligible = createMemo(() =>
    canUsePublicSharingTarget(options.byosConfig()),
  )
  const cacheKey = createMemo(() =>
    getByosSnapshotKey(options.byosConfig(), ''),
  )

  const [resolvedGitLabPublic, setResolvedGitLabPublic] = createSignal<{
    key: string
    isPublic: boolean
  } | null>(null)

  createEffect(() => {
    const config = options.byosConfig()
    const eligible = isTargetEligible()
    const key = cacheKey()
    const authenticated = options.isAuthenticated()

    if (!eligible || config.provider !== 'gitlab') {
      return
    }
    const cached = gitlabPublicCache.get(key)
    if (cached !== undefined) {
      setResolvedGitLabPublic({ key, isPublic: cached })
      return
    }

    let active = true
    const checkVisibility = async () => {
      const provider = createRemoteStorageProvider(config)
      if (!(provider instanceof GitLabStorageProvider)) {
        if (active) setResolvedGitLabPublic({ key, isPublic: false })
        return
      }
      const token = authenticated
        ? await options.getValidToken().catch(() => null)
        : null
      const isPublic = await provider.isPublicProject(token)
      gitlabPublicCache.set(key, isPublic)
      if (active) {
        setResolvedGitLabPublic({ key, isPublic })
      }
    }
    void checkVisibility()
    onCleanup(() => {
      active = false
    })
  })

  return createMemo(() => {
    if (!isTargetEligible()) return false
    const config = options.byosConfig()
    if (config.provider === 's3') return true
    const key = cacheKey()
    const cached = gitlabPublicCache.get(key)
    if (cached !== undefined) return cached
    const resolved = resolvedGitLabPublic()
    if (resolved && resolved.key === key) {
      return resolved.isPublic
    }
    return false
  })
}
