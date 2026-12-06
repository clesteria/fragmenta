import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createAuthClient,
  createRemoteStorageProvider,
  detectPublicByosConfigConflict,
  getByosSnapshotKey,
  getStorageProviderMeta,
  loadByosConfig,
  saveByosConfig,
  type ByosConfig,
  type OAuthToken,
  type PublicByosConfigConflict,
} from '../byos'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'

export interface PendingRemoteMigration {
  config: ByosConfig
  token: string
  remoteExists: boolean
  confirmingOverwrite: boolean
}

interface UseByosAuthOptions {
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  onRequireSettings: () => void
  onSessionChanged?: () => void
}

export interface TokenResolutionResult {
  token: string | null
  updatedSession: OAuthToken | null
  cleared: boolean
}

export interface SharedTokenResolver {
  resolve: (
    overrideResolveValidToken?: () => Promise<TokenResolutionResult>,
  ) => Promise<string | null>
  subscribe: (listener: (result: TokenResolutionResult) => void) => () => void
  invalidate: () => void
}

/**
 * 同時に走ったトークン解決（リフレッシュ含む）を 1 本の Promise に集約するリゾルバを生成する。
 * リフレッシュトークンのローテーション環境での二重リフレッシュ競合を防ぐ。
 */
export function createSharedTokenResolver(options?: {
  resolveValidToken?: () => Promise<TokenResolutionResult>
  onResolved?: (result: TokenResolutionResult) => void
}): SharedTokenResolver {
  let inFlight: Promise<string | null> | null = null
  let epoch = 0
  const listeners = new Set<(result: TokenResolutionResult) => void>()

  return {
    resolve(overrideResolveValidToken) {
      if (inFlight) {
        return inFlight
      }
      const execute = overrideResolveValidToken ?? options?.resolveValidToken
      if (!execute) {
        return Promise.reject(
          new Error('トークン解決処理が設定されていません'),
        )
      }
      const currentEpoch = epoch
      const promise = execute()
        .then((result) => {
          if (currentEpoch === epoch) {
            options?.onResolved?.(result)
            for (const listener of listeners) {
              listener(result)
            }
          }
          return result.token
        })
        .finally(() => {
          if (inFlight === promise) {
            inFlight = null
          }
        })
      inFlight = promise
      return promise
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    invalidate() {
      epoch += 1
      inFlight = null
    },
  }
}

const sharedTokenResolvers = new Map<string, SharedTokenResolver>()

/**
 * 接続設定キー・プロバイダ単位のトークンリゾルバ共有スコープキーを返す。
 */
export function getTokenResolverScopeKey(config: ByosConfig): string {
  return getByosSnapshotKey(config, '')
}

/**
 * React コンポーネント寿命から独立したモジュールスコープの共有トークンリゾルバを取得する。
 */
export function getSharedTokenResolver(scopeKey: string): SharedTokenResolver {
  let resolver = sharedTokenResolvers.get(scopeKey)
  if (!resolver) {
    resolver = createSharedTokenResolver()
    sharedTokenResolvers.set(scopeKey, resolver)
  }
  return resolver
}

/**
 * テスト用にモジュールスコープのリゾルバキャッシュを初期化する。
 */
export function resetSharedTokenResolversForTest(): void {
  for (const resolver of sharedTokenResolvers.values()) {
    resolver.invalidate()
  }
  sharedTokenResolvers.clear()
}

/**
 * BYOS の接続設定・認証セッション・OAuth コールバック・初回リモート移行確認を管理するフック。
 */
export function useByosAuth({
  snapshotStore,
  imageStore,
  onRequireSettings,
  onSessionChanged,
}: UseByosAuthOptions) {
  const [byosConfig, setByosConfig] = useState<ByosConfig>(() =>
    loadByosConfig(),
  )
  const providerMeta = useMemo(
    () => getStorageProviderMeta(byosConfig.provider),
    [byosConfig.provider],
  )
  const authClient = useMemo(
    () => createAuthClient(byosConfig.provider),
    [byosConfig.provider],
  )
  const [authToken, setAuthToken] = useState<OAuthToken | null>(() =>
    createAuthClient(loadByosConfig().provider).loadSession(),
  )
  const [authError, setAuthError] = useState<string | null>(null)
  const [pendingRemoteMigration, setPendingRemoteMigration] =
    useState<PendingRemoteMigration | null>(null)
  const [isMigratingRemote, setIsMigratingRemote] = useState(false)
  const [publicConfigConflict, setPublicConfigConflict] =
    useState<PublicByosConfigConflict | null>(() =>
      detectPublicByosConfigConflict(),
    )

  const authTokenRef = useRef<OAuthToken | null>(authToken)
  authTokenRef.current = authToken

  const resolverScopeKey = useMemo(
    () => getTokenResolverScopeKey(byosConfig),
    [byosConfig],
  )
  const tokenResolver = useMemo(
    () => getSharedTokenResolver(resolverScopeKey),
    [resolverScopeKey],
  )
  const tokenResolverRef = useRef(tokenResolver)
  tokenResolverRef.current = tokenResolver

  useEffect(() => {
    return tokenResolver.subscribe((resolved) => {
      if (resolved.cleared) {
        authTokenRef.current = null
        setAuthToken(null)
      } else if (
        resolved.updatedSession &&
        resolved.updatedSession !== authTokenRef.current
      ) {
        authTokenRef.current = resolved.updatedSession
        setAuthToken(resolved.updatedSession)
      }
    })
  }, [tokenResolver])

  // 初回マウント時の OAuth 2.0 PKCE 等の認証リダイレクトコールバック処理
  useEffect(() => {
    let active = true
    const processCallback = async () => {
      try {
        const token = await authClient.completeRedirectCallback(byosConfig)
        if (active && token) {
          tokenResolverRef.current.invalidate()
          authTokenRef.current = token
          setAuthToken(token)
          setAuthError(null)
          const latestConfig = loadByosConfig()
          if (latestConfig.mode === 'remote') {
            const snapKey = getByosSnapshotKey(
              latestConfig,
              'data/default.json',
            )
            const existingSnap = await snapshotStore.load(snapKey)
            if (!existingSnap) {
              const provider = createRemoteStorageProvider(latestConfig)
              const { checkRemoteManifestExists } =
                await import('../byos/remoteMigration')
              const { exists } = await checkRemoteManifestExists(
                provider,
                token.access_token,
              )
              if (active) {
                setPendingRemoteMigration({
                  config: latestConfig,
                  token: token.access_token,
                  remoteExists: exists,
                  confirmingOverwrite: false,
                })
              }
            }
          }
        }
      } catch (e) {
        if (active) {
          setAuthError(
            e instanceof Error ? e.message : 'OAuth 認証に失敗しました',
          )
        }
      }
    }
    void processCallback()
    return () => {
      active = false
    }
    // 初回マウント時の URL コールバックのみ処理する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const getValidToken = useCallback(async (): Promise<string | null> => {
    return tokenResolver.resolve(() =>
      authClient.resolveValidToken(byosConfig, authTokenRef.current),
    )
  }, [tokenResolver, authClient, byosConfig])

  const startMigrationCheck = useCallback(
    async (nextConfig: ByosConfig, token: string) => {
      try {
        const provider = createRemoteStorageProvider(nextConfig)
        const { checkRemoteManifestExists } =
          await import('../byos/remoteMigration')
        const { exists } = await checkRemoteManifestExists(provider, token)
        setPendingRemoteMigration({
          config: nextConfig,
          token,
          remoteExists: exists,
          confirmingOverwrite: false,
        })
      } catch (e) {
        setAuthError(
          e instanceof Error
            ? e.message
            : '外部データストアの状態確認に失敗しました',
        )
      }
    },
    [],
  )

  const executeMigrationUploadLocal = useCallback(
    async (onCompleted: (nextActiveWorkspaceId: string) => Promise<void>) => {
      if (!pendingRemoteMigration || isMigratingRemote) return
      setIsMigratingRemote(true)
      setAuthError(null)
      try {
        const { collectLocalWorkspaceBundles, pushWorkspaceBundlesToRemote } =
          await import('../byos/remoteMigration')
        const bundles = await collectLocalWorkspaceBundles(imageStore)
        const provider = createRemoteStorageProvider(
          pendingRemoteMigration.config,
        )
        const { activeWorkspaceId: nextActiveId } =
          await pushWorkspaceBundlesToRemote({
            provider,
            token: pendingRemoteMigration.token,
            config: pendingRemoteMigration.config,
            snapshotStore,
            imageStore,
            bundles,
            mode: 'replace_all',
            commitMessage: 'fragmenta: initial migration from local storage',
          })
        setPendingRemoteMigration(null)
        await onCompleted(nextActiveId)
      } catch (e) {
        setAuthError(
          e instanceof Error
            ? e.message
            : 'ローカルデータの外部保存に失敗しました',
        )
        setPendingRemoteMigration(null)
      } finally {
        setIsMigratingRemote(false)
      }
    },
    [pendingRemoteMigration, isMigratingRemote, imageStore, snapshotStore],
  )

  const executeMigrationUseRemote = useCallback(
    async (onCompleted: () => Promise<void>) => {
      setPendingRemoteMigration(null)
      await onCompleted()
    },
    [],
  )

  const handleSaveByosConfig = useCallback(
    (nextConfig: ByosConfig) => {
      const prevKey = getByosSnapshotKey(byosConfig, '')
      const nextKey = getByosSnapshotKey(nextConfig, '')
      const shouldCheckMigration =
        nextConfig.mode === 'remote' &&
        (byosConfig.mode !== 'remote' || prevKey !== nextKey)

      const saved = saveByosConfig(nextConfig)
      tokenResolverRef.current.invalidate()
      setByosConfig(saved)
      const session = createAuthClient(saved.provider).loadSession()
      authTokenRef.current = session
      setAuthToken(session)
      onSessionChanged?.()

      if (shouldCheckMigration && session?.access_token) {
        void startMigrationCheck(saved, session.access_token)
      }
    },
    [byosConfig, onSessionChanged, startMigrationCheck],
  )

  const handleLogin = useCallback(() => {
    const latestConfig = loadByosConfig()
    const latestMeta = getStorageProviderMeta(latestConfig.provider)
    if (
      latestMeta.authMethod === 'sigv4' ||
      (latestMeta.requiresClientId && !latestConfig.clientId)
    ) {
      onRequireSettings()
      return
    }
    void createAuthClient(latestConfig.provider)
      .startLogin(latestConfig)
      .catch((e) => {
        setAuthError(
          e instanceof Error ? e.message : 'ログインの開始に失敗しました',
        )
      })
  }, [onRequireSettings])

  const invalidateAuthSession = useCallback(() => {
    tokenResolverRef.current.invalidate()
    authClient.clearSession()
    authTokenRef.current = null
    setAuthToken(null)
  }, [authClient])

  const handleLogout = useCallback(() => {
    invalidateAuthSession()
    if (byosConfig.provider === 's3') {
      setByosConfig(loadByosConfig())
    }
    onSessionChanged?.()
  }, [invalidateAuthSession, byosConfig.provider, onSessionChanged])

  const switchToLocalMode = useCallback(() => {
    tokenResolverRef.current.invalidate()
    authClient.clearSession()
    authTokenRef.current = null
    setAuthToken(null)
    const localConfig = saveByosConfig({ ...byosConfig, mode: 'local' })
    setByosConfig(localConfig)
  }, [authClient, byosConfig])

  const resolvePublicConfigConflict = useCallback(() => {
    if (!publicConfigConflict) return
    tokenResolverRef.current.invalidate()
    authClient.clearSession()
    authTokenRef.current = null
    setAuthToken(null)
    const saved = saveByosConfig(publicConfigConflict.buildDefaultConfig)
    setByosConfig(saved)
    setPublicConfigConflict(null)
    onSessionChanged?.()
  }, [authClient, onSessionChanged, publicConfigConflict])

  return {
    byosConfig,
    providerMeta,
    authToken,
    authError,
    setAuthError,
    pendingRemoteMigration,
    setPendingRemoteMigration,
    isMigratingRemote,
    publicConfigConflict,
    getValidToken,
    startMigrationCheck,
    executeMigrationUploadLocal,
    executeMigrationUseRemote,
    handleSaveByosConfig,
    handleLogin,
    handleLogout,
    invalidateAuthSession,
    switchToLocalMode,
    resolvePublicConfigConflict,
  }
}
