import {
  createEffect,
  createMemo,
  createSignal,
  onSettled,
  untrack,
  type Accessor,
} from 'solid-js'
import {
  assertTauriS3CredentialsForSave,
  checkRemoteWorkspaceById,
  clearPendingRemoteConnectDraft,
  createAuthClient,
  createRemoteStorageProvider,
  getByosSnapshotKey,
  getPendingPkceWorkspaceId,
  getPendingRemoteConnectDraft,
  getStorageProviderMeta,
  getWorkspaceSyncFilePath,
  isSameByosRemoteTarget,
  resolveWorkspaceByosConfig,
  savePendingRemoteConnectDraft,
  type ByosConfig,
  type OAuthToken,
  type PendingRemoteConnectDraft,
  type PublicEnvConfigResolution,
  type RemoteWorkspaceCheckResult,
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
import { kvStore } from '../storage/kvStore'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { NoteSortBy, WorkspaceIconKey, WorkspaceMeta } from '../types'

export interface PendingRemoteConnectMissing {
  draft: PendingRemoteConnectDraft
  token: string | null
}

export interface CreateWorkspaceInput {
  name: string
  id?: string
  icon?: WorkspaceIconKey
  showNoteDate?: boolean
  noteDateFormat?: string
  focusNoteDateFormat?: string
  readOnlySortBy?: NoteSortBy
  byosConfig?: ByosConfig
}

export interface CreateByosAuthStoreOptions {
  byosConfig: Accessor<ByosConfig>
  activeWorkspaceId: Accessor<string>
  workspaces: Accessor<readonly WorkspaceMeta[]>
  onSaveWorkspaceByosConfig: (
    workspaceId: string,
    config: ByosConfig,
  ) => ByosConfig
  onCreateWorkspace?: (input: CreateWorkspaceInput) => Promise<WorkspaceMeta>
  onSelectWorkspace?: (workspaceId: string) => void
  publicEnvResolution?: PublicEnvConfigResolution
  snapshotStore: SnapshotStore
  imageStore: ImageStore
  locale?: () => Locale
  onRequireSettings: () => void
  onSessionChanged?: () => void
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
  const [pendingRemoteConnectMissing, setPendingRemoteConnectMissing] =
    createSignal<PendingRemoteConnectMissing | null>(null)

  const resolverScopeKey = createMemo(() =>
    getTokenResolverScopeKey(byosConfig()),
  )
  const tokenResolver = createMemo(() =>
    getSharedTokenResolver(resolverScopeKey()),
  )

  // アクティブワークスペースや接続設定が切り替わったとき、対応する保存済みトークンを再利用する
  createEffect(byosConfig, (config) => {
    const session = createAuthClient(config.provider).loadSession(config)
    setAuthToken(session)
  })

  createEffect(tokenResolver, (resolver) => {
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
    return unsubscribe
  })

  const finalizeExistingRemoteConnect = async (
    draft: PendingRemoteConnectDraft,
    checkResult: Extract<RemoteWorkspaceCheckResult, { exists: true }>,
  ) => {
    if (!options.onCreateWorkspace) {
      throw new Error('onCreateWorkspace is not configured')
    }
    const syncFilePath = getWorkspaceSyncFilePath({ id: draft.targetId })
    const snapKey = getByosSnapshotKey(draft.byosConfig, syncFilePath)
    await options.snapshotStore.save(snapKey, {
      revision: checkResult.revision,
      notes: checkResult.data.notes,
      decks: checkResult.data.decks ?? [],
      hasPendingChanges: false,
      updatedAt: new Date().toISOString(),
    })
    const created = await options.onCreateWorkspace({
      name: draft.name,
      id: draft.targetId,
      icon: draft.icon,
      showNoteDate: draft.showNoteDate,
      noteDateFormat: draft.noteDateFormat,
      focusNoteDateFormat: draft.focusNoteDateFormat,
      readOnlySortBy: draft.readOnlySortBy,
      byosConfig: draft.byosConfig,
    })
    tokenResolver().invalidate()
    const savedConfig = resolveWorkspaceByosConfig(created)
    const session = createAuthClient(savedConfig.provider).loadSession(
      savedConfig,
    )
    setAuthToken(session)
    options.onSessionChanged?.()
    return created
  }

  const checkMigrationIfSnapshotMissing = async (
    targetConfig: ByosConfig,
    token: string,
    workspaceId: string,
    isActive: () => boolean = () => true,
  ) => {
    if (targetConfig.mode !== 'remote') return
    const syncFilePath = getWorkspaceSyncFilePath({ id: workspaceId })
    const snapKey = getByosSnapshotKey(targetConfig, syncFilePath)
    const existingSnap = await options.snapshotStore.load(snapKey)
    if (!existingSnap) {
      const provider = createRemoteStorageProvider(targetConfig)
      const res = await provider.pullRawFile({
        filePath: syncFilePath,
        token,
      })
      if (isActive()) {
        setPendingRemoteMigration({
          config: targetConfig,
          token,
          remoteExists: res.exists,
          confirmingOverwrite: false,
        })
      }
    }
  }

  // 初回マウント時の OAuth 2.0 PKCE 等の認証リダイレクトコールバック処理（Web 版のみ）
  onSettled(() => {
    if (import.meta.env.VITE_TAURI === 'true') {
      return
    }
    let active = true
    const processCallback = async () => {
      const pendingConnect = getPendingRemoteConnectDraft()
      try {
        if (pendingConnect) {
          const targetConfig = pendingConnect.byosConfig
          const targetClient = createAuthClient(targetConfig.provider)
          const token =
            await targetClient.completeRedirectCallback(targetConfig)
          if (active && token) {
            clearPendingRemoteConnectDraft()
            tokenResolver().invalidate()
            setAuthToken(token)
            setAuthError(null)
            const res = await checkRemoteWorkspaceById(
              targetConfig,
              pendingConnect.targetId,
              token.access_token,
            )
            if (!active) return
            if (res.exists) {
              await finalizeExistingRemoteConnect(pendingConnect, res)
            } else {
              setPendingRemoteConnectMissing({
                draft: pendingConnect,
                token: token.access_token,
              })
            }
          }
          return
        }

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
          await checkMigrationIfSnapshotMissing(
            targetConfig,
            token.access_token,
            targetWorkspace?.id ?? options.activeWorkspaceId(),
            () => active,
          )
        }
      } catch (e) {
        if (pendingConnect) {
          clearPendingRemoteConnectDraft()
        }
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
    return () => {
      active = false
    }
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
      const localRepo = new LocalNoteRepository(wsId, options.imageStore, {
        snapshotStore: options.snapshotStore,
      })
      const [notes, decks] = await Promise.all([
        localRepo.getAllNotes(),
        localRepo.getDecks(),
      ])
      const exportedNotes = toExportedNotes(notes)
      const serialized = serializeWorkspaceData(
        exportedNotes,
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
    assertTauriS3CredentialsForSave(nextConfig)
    const normalizedNext: ByosConfig =
      import.meta.env.VITE_TAURI === 'true' && nextConfig.provider === 's3'
        ? { ...nextConfig, s3PublicUrl: '' }
        : nextConfig
    const current = byosConfig()
    const syncFilePath = getWorkspaceSyncFilePath({
      id: options.activeWorkspaceId(),
    })
    const prevKey = getByosSnapshotKey(current, syncFilePath)
    const nextKey = getByosSnapshotKey(normalizedNext, syncFilePath)
    const shouldCheckMigration =
      normalizedNext.mode === 'remote' &&
      (current.mode !== 'remote' || prevKey !== nextKey)

    const saved = options.onSaveWorkspaceByosConfig(
      options.activeWorkspaceId(),
      normalizedNext,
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
    const targetWorkspaceId = options.activeWorkspaceId()
    void createAuthClient(latestConfig.provider)
      .startLogin(latestConfig, { workspaceId: targetWorkspaceId })
      .then(async (token) => {
        if (!token) return
        if (targetWorkspaceId !== options.activeWorkspaceId()) {
          return
        }
        tokenResolver().invalidate()
        setAuthToken(token)
        setAuthError(null)
        await checkMigrationIfSnapshotMissing(
          latestConfig,
          token.access_token,
          targetWorkspaceId,
          () => targetWorkspaceId === options.activeWorkspaceId(),
        )
        if (targetWorkspaceId === options.activeWorkspaceId()) {
          options.onSessionChanged?.()
        }
      })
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
        ...(import.meta.env.VITE_TAURI === 'true'
          ? { mode: 'local' as const }
          : {}),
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

  const connectRemoteWorkspaceById = async (
    draft: PendingRemoteConnectDraft,
    optionsConnect?: { forceOAuthRedirect?: boolean },
  ): Promise<'connected' | 'missing' | 'redirecting'> => {
    const config = draft.byosConfig
    const client = createAuthClient(config.provider)
    const session = client.loadSession(config)
    const resolved = session
      ? await client.resolveValidToken(config, session)
      : null
    const token = resolved?.token ?? null

    if (
      config.provider === 'gitlab' &&
      config.clientId.trim().length > 0 &&
      (optionsConnect?.forceOAuthRedirect || !token)
    ) {
      if (import.meta.env.VITE_TAURI === 'true') {
        const loggedInToken = await client.startLogin(config)
        if (!loggedInToken) {
          return 'redirecting'
        }
        clearPendingRemoteConnectDraft()
        tokenResolver().invalidate()
        setAuthToken(loggedInToken)
        setAuthError(null)
        const res = await checkRemoteWorkspaceById(
          config,
          draft.targetId,
          loggedInToken.access_token,
        )
        if (res.exists) {
          await finalizeExistingRemoteConnect(draft, res)
          return 'connected'
        }
        setPendingRemoteConnectMissing({
          draft,
          token: loggedInToken.access_token,
        })
        return 'missing'
      }
      savePendingRemoteConnectDraft(draft)
      await client.startLogin(config)
      return 'redirecting'
    }

    const res = await checkRemoteWorkspaceById(config, draft.targetId, token)
    if (res.exists) {
      await finalizeExistingRemoteConnect(draft, res)
      return 'connected'
    }
    setPendingRemoteConnectMissing({
      draft,
      token,
    })
    return 'missing'
  }

  const cancelMissingRemoteConnect = () => {
    setPendingRemoteConnectMissing(null)
  }

  const createNewOnMissingRemoteConnect = async () => {
    const missing = pendingRemoteConnectMissing()
    if (!missing || !options.onCreateWorkspace) return
    setPendingRemoteConnectMissing(null)
    try {
      const created = await options.onCreateWorkspace({
        name: missing.draft.name,
        icon: missing.draft.icon,
        showNoteDate: missing.draft.showNoteDate,
        noteDateFormat: missing.draft.noteDateFormat,
        focusNoteDateFormat: missing.draft.focusNoteDateFormat,
        readOnlySortBy: missing.draft.readOnlySortBy,
        byosConfig: missing.draft.byosConfig,
      })
      const savedConfig = resolveWorkspaceByosConfig(created)
      tokenResolver().invalidate()
      const session = createAuthClient(savedConfig.provider).loadSession(
        savedConfig,
      )
      setAuthToken(session)
      setPendingRemoteMigration({
        config: savedConfig,
        token: missing.token ?? session?.access_token ?? '',
        remoteExists: false,
        confirmingOverwrite: false,
      })
    } catch (e) {
      setAuthError(
        resolveLocalizedErrorMessage(e, options.locale?.() ?? DEFAULT_LOCALE, {
          en: 'Failed to create workspace',
          ja: 'Workspace の作成に失敗しました',
        }),
      )
    }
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
    pendingRemoteConnectMissing,
    getValidToken,
    startMigrationCheck,
    executeMigrationUploadLocal,
    executeMigrationUseRemote,
    connectRemoteWorkspaceById,
    cancelMissingRemoteConnect,
    createNewOnMissingRemoteConnect,
    handleSaveByosConfig,
    handleAfterSaveWorkspaceByosConfig,
    handleLogin,
    handleLogout,
    invalidateAuthSession,
    switchToLocalMode,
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
    const raw = kvStore.getItem('fragmenta_workspaces_v1')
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
