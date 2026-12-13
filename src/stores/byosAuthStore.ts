import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  untrack,
} from 'solid-js'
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
import {
  getSharedTokenResolver,
  getTokenResolverScopeKey,
  type PendingRemoteMigration,
} from '../hooks/useByosAuth'
import {
  DEFAULT_LOCALE,
  resolveLocalizedErrorMessage,
  type Locale,
} from '../domain'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'

export interface CreateByosAuthStoreOptions {
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  locale?: () => Locale
  onRequireSettings: () => void
  onSessionChanged?: () => void
}

/**
 * BYOS の接続設定・認証セッション・OAuth コールバック・初回リモート移行確認を管理するストア。
 */
export function createByosAuthStore(options: CreateByosAuthStoreOptions) {
  const [byosConfig, setByosConfig] = createSignal<ByosConfig>(loadByosConfig())
  const providerMeta = createMemo(() =>
    getStorageProviderMeta(byosConfig().provider),
  )
  const authClient = createMemo(() => createAuthClient(byosConfig().provider))
  const [authToken, setAuthToken] = createSignal<OAuthToken | null>(
    createAuthClient(loadByosConfig().provider).loadSession(),
  )
  const [authError, setAuthError] = createSignal<string | null>(null)
  const [pendingRemoteMigration, setPendingRemoteMigration] =
    createSignal<PendingRemoteMigration | null>(null)
  const [isMigratingRemote, setIsMigratingRemote] = createSignal(false)
  const [publicConfigConflict, setPublicConfigConflict] =
    createSignal<PublicByosConfigConflict | null>(
      detectPublicByosConfigConflict(),
    )

  const resolverScopeKey = createMemo(() =>
    getTokenResolverScopeKey(byosConfig()),
  )
  const tokenResolver = createMemo(() =>
    getSharedTokenResolver(resolverScopeKey()),
  )

  createEffect(() => {
    const resolver = tokenResolver()
    const unsubscribe = resolver.subscribe((resolved) => {
      if (resolved.cleared) {
        setAuthToken(null)
      } else if (
        resolved.updatedSession &&
        resolved.updatedSession !== untrack(authToken)
      ) {
        setAuthToken(resolved.updatedSession)
      }
    })
    onCleanup(unsubscribe)
  })

  // 初回マウント時の OAuth 2.0 PKCE 等の認証リダイレクトコールバック処理
  onMount(() => {
    let active = true
    const processCallback = async () => {
      try {
        const token = await authClient().completeRedirectCallback(byosConfig())
        if (active && token) {
          tokenResolver().invalidate()
          setAuthToken(token)
          setAuthError(null)
          const latestConfig = loadByosConfig()
          if (latestConfig.mode === 'remote') {
            const snapKey = getByosSnapshotKey(
              latestConfig,
              'data/default.json',
            )
            const existingSnap = await options.snapshotStore.load(snapKey)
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
            resolveLocalizedErrorMessage(
              e,
              options.locale?.() ?? DEFAULT_LOCALE,
              {
                en: 'OAuth authentication failed',
                ja: 'OAuth 認証に失敗しました',
              },
            ),
          )
        }
      }
    }
    void processCallback()
    onCleanup(() => {
      active = false
    })
  })

  const getValidToken = async (): Promise<string | null> => {
    const config = byosConfig()
    const client = authClient()
    const token = authToken()
    return tokenResolver().resolve(() =>
      client.resolveValidToken(config, token),
    )
  }

  const startMigrationCheck = async (nextConfig: ByosConfig, token: string) => {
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
        resolveLocalizedErrorMessage(e, options.locale?.() ?? DEFAULT_LOCALE, {
          en: 'Failed to check remote storage status',
          ja: '外部データストアの状態確認に失敗しました',
        }),
      )
    }
  }

  const executeMigrationUploadLocal = async (
    onCompleted: (nextActiveWorkspaceId: string) => Promise<void>,
  ) => {
    const migration = pendingRemoteMigration()
    if (!migration || isMigratingRemote()) return
    setIsMigratingRemote(true)
    setAuthError(null)
    try {
      const { collectLocalWorkspaceBundles, pushWorkspaceBundlesToRemote } =
        await import('../byos/remoteMigration')
      const bundles = await collectLocalWorkspaceBundles(options.imageStore)
      const provider = createRemoteStorageProvider(migration.config)
      const { activeWorkspaceId: nextActiveId } =
        await pushWorkspaceBundlesToRemote({
          provider,
          token: migration.token,
          config: migration.config,
          snapshotStore: options.snapshotStore,
          imageStore: options.imageStore,
          bundles,
          mode: 'replace_all',
          commitMessage: 'fragmenta: initial migration from local storage',
        })
      setPendingRemoteMigration(null)
      await onCompleted(nextActiveId)
    } catch (e) {
      setAuthError(
        resolveLocalizedErrorMessage(e, options.locale?.() ?? DEFAULT_LOCALE, {
          en: 'Failed to save local data to remote storage',
          ja: 'ローカルデータの外部保存に失敗しました',
        }),
      )
      setPendingRemoteMigration(null)
    } finally {
      setIsMigratingRemote(false)
    }
  }

  const executeMigrationUseRemote = async (
    onCompleted: () => Promise<void>,
  ) => {
    setPendingRemoteMigration(null)
    await onCompleted()
  }

  const handleSaveByosConfig = (nextConfig: ByosConfig) => {
    const current = byosConfig()
    const prevKey = getByosSnapshotKey(current, '')
    const nextKey = getByosSnapshotKey(nextConfig, '')
    const shouldCheckMigration =
      nextConfig.mode === 'remote' &&
      (current.mode !== 'remote' || prevKey !== nextKey)

    const saved = saveByosConfig(nextConfig)
    tokenResolver().invalidate()
    setByosConfig(saved)
    const session = createAuthClient(saved.provider).loadSession()
    setAuthToken(session)
    options.onSessionChanged?.()

    if (shouldCheckMigration && session?.access_token) {
      void startMigrationCheck(saved, session.access_token)
    }
  }

  const handleLogin = () => {
    const latestConfig = loadByosConfig()
    const latestMeta = getStorageProviderMeta(latestConfig.provider)
    if (
      latestMeta.authMethod === 'sigv4' ||
      (latestMeta.requiresClientId && !latestConfig.clientId)
    ) {
      options.onRequireSettings()
      return
    }
    void createAuthClient(latestConfig.provider)
      .startLogin(latestConfig)
      .catch((e) => {
        setAuthError(
          resolveLocalizedErrorMessage(
            e,
            options.locale?.() ?? DEFAULT_LOCALE,
            {
              en: 'Failed to start sign-in',
              ja: 'ログインの開始に失敗しました',
            },
          ),
        )
      })
  }

  const invalidateAuthSession = () => {
    tokenResolver().invalidate()
    authClient().clearSession()
    setAuthToken(null)
  }

  const handleLogout = () => {
    invalidateAuthSession()
    if (byosConfig().provider === 's3') {
      setByosConfig(loadByosConfig())
    }
    options.onSessionChanged?.()
  }

  const switchToLocalMode = () => {
    tokenResolver().invalidate()
    authClient().clearSession()
    setAuthToken(null)
    const localConfig = saveByosConfig({ ...byosConfig(), mode: 'local' })
    setByosConfig(localConfig)
  }

  const resolvePublicConfigConflict = () => {
    const conflict = publicConfigConflict()
    if (!conflict) return
    tokenResolver().invalidate()
    authClient().clearSession()
    setAuthToken(null)
    const saved = saveByosConfig(conflict.buildDefaultConfig)
    setByosConfig(saved)
    setPublicConfigConflict(null)
    options.onSessionChanged?.()
  }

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

export type ByosAuthStore = ReturnType<typeof createByosAuthStore>
