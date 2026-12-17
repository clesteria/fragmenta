import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  untrack,
  type Accessor,
} from 'solid-js'
import {
  createAuthClient,
  createRemoteStorageProvider,
  getByosSnapshotKey,
  getPendingPkceWorkspaceId,
  getStorageProviderMeta,
  getWorkspaceSyncFilePath,
  isSameByosRemoteTarget,
  resolveWorkspaceByosConfig,
  type ByosConfig,
  type OAuthToken,
  type PublicByosConfigConflict,
  type PublicEnvConfigResolution,
} from '../byos'
import {
  DEFAULT_LOCALE,
  resolveLocalizedErrorMessage,
  serializeWorkspaceData,
  toExportedNotes,
  toWorkspaceRemoteMeta,
  type Locale,
} from '../domain'
import {
  getSharedTokenResolver,
  getTokenResolverScopeKey,
  type PendingRemoteMigration,
} from '../hooks/useByosAuth'
import { LocalNoteRepository } from '../repositories'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'

export interface CreateByosAuthStoreOptions {
  byosConfig: Accessor<ByosConfig>
  activeWorkspaceId: Accessor<string>
  workspaces: Accessor<readonly WorkspaceMeta[]>
  onSaveWorkspaceByosConfig: (
    workspaceId: string,
    config: ByosConfig,
  ) => ByosConfig
  onSelectWorkspace?: (workspaceId: string) => void
  publicEnvResolution?: PublicEnvConfigResolution
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  locale?: () => Locale
  onRequireSettings: () => void
  onSessionChanged?: () => void
}

function detectWorkspacePublicConflict(
  workspaces: readonly WorkspaceMeta[],
  activeConfig: ByosConfig,
  publicEnv?: PublicEnvConfigResolution,
): PublicByosConfigConflict | null {
  const buildDefaultConfig = publicEnv?.config
  if (!buildDefaultConfig) return null
  const hasMatchingWorkspace = workspaces.some((ws) =>
    isSameByosRemoteTarget(resolveWorkspaceByosConfig(ws), buildDefaultConfig),
  )
  if (hasMatchingWorkspace) return null
  return {
    buildDefaultConfig,
    storedConfig: activeConfig,
  }
}

/**
 * ワークスペース単位の BYOS 接続設定・認証セッション・OAuth コールバックを管理するストア。
 */
export function createByosAuthStore(options: CreateByosAuthStoreOptions) {
  const byosConfig = options.byosConfig
  const providerMeta = createMemo(() =>
    getStorageProviderMeta(byosConfig().provider),
  )
  const authClient = createMemo(() => createAuthClient(byosConfig().provider))
  const [authToken, setAuthToken] = createSignal<OAuthToken | null>(
    createAuthClient(untrack(byosConfig).provider).loadSession(
      untrack(byosConfig),
    ),
  )
  const [authError, setAuthError] = createSignal<string | null>(null)
  const [pendingRemoteMigration, setPendingRemoteMigration] =
    createSignal<PendingRemoteMigration | null>(null)
  const [isMigratingRemote, setIsMigratingRemote] = createSignal(false)
  const [publicConfigConflict, setPublicConfigConflict] =
    createSignal<PublicByosConfigConflict | null>(
      detectWorkspacePublicConflict(
        untrack(options.workspaces),
        untrack(byosConfig),
        options.publicEnvResolution,
      ),
    )

  const resolverScopeKey = createMemo(() =>
    getTokenResolverScopeKey(byosConfig()),
  )
  const tokenResolver = createMemo(() =>
    getSharedTokenResolver(resolverScopeKey()),
  )

  // アクティブワークスペースや接続設定が切り替わったとき、対応する保存済みトークンを再利用する
  createEffect(() => {
    const config = byosConfig()
    const session = createAuthClient(config.provider).loadSession(config)
    setAuthToken(session)
  })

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
        const pendingWsId = getPendingPkceWorkspaceId()
        const targetWorkspace = pendingWsId
          ? options.workspaces().find((w) => w.id === pendingWsId)
          : undefined
        const targetConfig = targetWorkspace
          ? resolveWorkspaceByosConfig(targetWorkspace)
          : byosConfig()
        const targetClient = createAuthClient(targetConfig.provider)

        const token = await targetClient.completeRedirectCallback(targetConfig)
        if (active && token) {
          if (
            targetWorkspace &&
            targetWorkspace.id !== options.activeWorkspaceId()
          ) {
            options.onSelectWorkspace?.(targetWorkspace.id)
          }
          tokenResolver().invalidate()
          setAuthToken(token)
          setAuthError(null)
          if (targetConfig.mode === 'remote') {
            const syncFilePath = getWorkspaceSyncFilePath({
              id: targetWorkspace?.id ?? options.activeWorkspaceId(),
            })
            const snapKey = getByosSnapshotKey(targetConfig, syncFilePath)
            const existingSnap = await options.snapshotStore.load(snapKey)
            if (!existingSnap) {
              const provider = createRemoteStorageProvider(targetConfig)
              const res = await provider.pullRawFile({
                filePath: syncFilePath,
                token: token.access_token,
              })
              if (active) {
                setPendingRemoteMigration({
                  config: targetConfig,
                  token: token.access_token,
                  remoteExists: res.exists,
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

  /** 公開環境設定に対応するワークスペースで有効な認証セッションが成立しているか */
  const isPublicWorkspaceAuthenticated = createMemo(() => {
    const publicConfig = options.publicEnvResolution?.config
    if (!publicConfig) return false
    const publicWs = options
      .workspaces()
      .find((ws) =>
        isSameByosRemoteTarget(resolveWorkspaceByosConfig(ws), publicConfig),
      )
    if (!publicWs) return false
    if (options.activeWorkspaceId() === publicWs.id) {
      return authToken() !== null
    }
    const wsConfig = resolveWorkspaceByosConfig(publicWs)
    return createAuthClient(wsConfig.provider).loadSession(wsConfig) !== null
  })

  const startMigrationCheck = async (nextConfig: ByosConfig, token: string) => {
    try {
      const syncFilePath = getWorkspaceSyncFilePath({
        id: options.activeWorkspaceId(),
      })
      const provider = createRemoteStorageProvider(nextConfig)
      const res = await provider.pullRawFile({
        filePath: syncFilePath,
        token,
      })
      setPendingRemoteMigration({
        config: nextConfig,
        token,
        remoteExists: res.exists,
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
      const wsId = options.activeWorkspaceId()
      const activeWs = options.workspaces().find((w) => w.id === wsId)
      const syncFilePath = getWorkspaceSyncFilePath({ id: wsId })
      const localRepo = new LocalNoteRepository(wsId, options.imageStore)
      const [notes, tagConfigs, decks] = await Promise.all([
        localRepo.getAllNotes(),
        localRepo.getTagConfigs(),
        localRepo.getDecks(),
      ])
      const exportedNotes = toExportedNotes(notes)
      const serialized = serializeWorkspaceData(
        exportedNotes,
        tagConfigs,
        decks,
        activeWs ? toWorkspaceRemoteMeta(activeWs) : undefined,
      )
      const provider = createRemoteStorageProvider(migration.config)
      const existing = await provider.pullRawFile({
        filePath: syncFilePath,
        token: migration.token,
      })
      const commitRes = await provider.commitBatch({
        token: migration.token,
        commitMessage: 'fragmenta: initial workspace sync from local storage',
        actions: [
          {
            action: existing.exists ? 'update' : 'create',
            filePath: syncFilePath,
            content: serialized,
            lastCommitId: existing.exists
              ? (existing.revision ?? undefined)
              : undefined,
          },
        ],
      })
      const snapKey = getByosSnapshotKey(migration.config, syncFilePath)
      await options.snapshotStore.save(snapKey, {
        revision: commitRes.revision,
        notes: exportedNotes,
        tagConfigs,
        decks,
        hasPendingChanges: false,
        updatedAt: new Date().toISOString(),
      })
      setPendingRemoteMigration(null)
      await onCompleted(wsId)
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
    const syncFilePath = getWorkspaceSyncFilePath({
      id: options.activeWorkspaceId(),
    })
    const prevKey = getByosSnapshotKey(current, syncFilePath)
    const nextKey = getByosSnapshotKey(nextConfig, syncFilePath)
    const shouldCheckMigration =
      nextConfig.mode === 'remote' &&
      (current.mode !== 'remote' || prevKey !== nextKey)

    const saved = options.onSaveWorkspaceByosConfig(
      options.activeWorkspaceId(),
      nextConfig,
    )
    tokenResolver().invalidate()
    const session = createAuthClient(saved.provider).loadSession(saved)
    setAuthToken(session)
    options.onSessionChanged?.()

    if (shouldCheckMigration && session?.access_token) {
      void startMigrationCheck(saved, session.access_token)
    }
  }

  /**
   * ワークスペース編集モーダル等で BYOS 接続設定を保存した後に認証セッション同期・初回移行チェックを行う。
   */
  const handleAfterSaveWorkspaceByosConfig = (
    workspaceId: string,
    prevConfig: ByosConfig,
    nextConfig: ByosConfig,
  ) => {
    const syncFilePath = getWorkspaceSyncFilePath({ id: workspaceId })
    const prevKey = getByosSnapshotKey(prevConfig, syncFilePath)
    const nextKey = getByosSnapshotKey(nextConfig, syncFilePath)
    const shouldCheckMigration =
      nextConfig.mode === 'remote' &&
      (prevConfig.mode !== 'remote' || prevKey !== nextKey)

    tokenResolver().invalidate()
    const session = createAuthClient(nextConfig.provider).loadSession(
      nextConfig,
    )
    setAuthToken(session)

    if (shouldCheckMigration && session?.access_token) {
      if (workspaceId !== options.activeWorkspaceId()) {
        options.onSelectWorkspace?.(workspaceId)
      }
      void startMigrationCheck(nextConfig, session.access_token)
    }
  }

  const handleLogin = () => {
    const latestConfig = byosConfig()
    const latestMeta = getStorageProviderMeta(latestConfig.provider)
    if (
      latestMeta.authMethod === 'sigv4' ||
      (latestMeta.requiresClientId && !latestConfig.clientId)
    ) {
      options.onRequireSettings()
      return
    }
    void createAuthClient(latestConfig.provider)
      .startLogin(latestConfig, { workspaceId: options.activeWorkspaceId() })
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
    const config = byosConfig()
    tokenResolver().invalidate()
    authClient().clearSession(config)
    setAuthToken(null)
  }

  const handleLogout = () => {
    const config = byosConfig()
    invalidateAuthSession()
    if (config.provider === 's3') {
      options.onSaveWorkspaceByosConfig(options.activeWorkspaceId(), {
        ...config,
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
      })
    }
    options.onSessionChanged?.()
  }

  const switchToLocalMode = () => {
    const config = byosConfig()
    tokenResolver().invalidate()
    authClient().clearSession(config)
    setAuthToken(null)
    options.onSaveWorkspaceByosConfig(options.activeWorkspaceId(), {
      ...config,
      mode: 'local',
    })
  }

  const resolvePublicConfigConflict = () => {
    const conflict = publicConfigConflict()
    if (!conflict) return
    const current = byosConfig()
    tokenResolver().invalidate()
    authClient().clearSession(current)
    setAuthToken(null)
    options.onSaveWorkspaceByosConfig(
      options.activeWorkspaceId(),
      conflict.buildDefaultConfig,
    )
    setPublicConfigConflict(null)
    options.onSessionChanged?.()
  }

  return {
    byosConfig,
    providerMeta,
    authToken,
    isPublicWorkspaceAuthenticated,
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
    handleAfterSaveWorkspaceByosConfig,
    handleLogin,
    handleLogout,
    invalidateAuthSession,
    switchToLocalMode,
    resolvePublicConfigConflict,
  }
}

export type ByosAuthStore = ReturnType<typeof createByosAuthStore>

/**
 * 起動時の初期判定用に、公開環境設定に対応する有効な認証セッションが
 * localStorage / sessionStorage 上に存在するか同期的に確認する。
 */
export function hasStoredPublicWorkspaceSession(
  publicConfig: ByosConfig | null | undefined,
): boolean {
  if (!publicConfig) return false
  let storedWorkspaces: WorkspaceMeta[] = []
  try {
    const raw = localStorage.getItem('fragmenta_workspaces_v1')
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (Array.isArray(parsed)) {
      storedWorkspaces = parsed as WorkspaceMeta[]
    }
  } catch {
    storedWorkspaces = []
  }
  const publicWs = storedWorkspaces.find((ws) =>
    isSameByosRemoteTarget(resolveWorkspaceByosConfig(ws), publicConfig),
  )
  const targetConfig = publicWs
    ? resolveWorkspaceByosConfig(publicWs)
    : publicConfig
  return (
    createAuthClient(targetConfig.provider).loadSession(targetConfig) !== null
  )
}
