import {
  createAuthClient,
  getByosSnapshotKey,
  getLocalDefaultByosConfig,
  getWorkspaceSyncFilePath,
  resolveReusableS3Credentials,
  resolveWorkspaceByosConfig,
  sanitizeByosConfigForSave,
  saveReusableS3Credentials,
  type ByosConfig,
} from '../byos'
import {
  buildWorkspaceFilePath,
  createLocalizedError,
  DEFAULT_ACCENT_COLOR,
  generateWorkspaceId,
  isValidAccentColor,
  normalizeWorkspaceDisplayPreferences,
  toWorkspaceRemoteMeta,
  validateWorkspaceId,
} from '../domain'
import type { SnapshotStore } from '../storage/snapshotStore'
import type {
  AccentColor,
  NoteSortBy,
  WorkspaceIconKey,
  WorkspaceMeta,
  WorkspaceRemoteMeta,
} from '../types'

export interface CreateWorkspaceInput {
  name: string
  id?: string
  icon?: WorkspaceIconKey
  accent?: AccentColor
  showNoteDate?: boolean
  noteDateFormat?: string
  focusNoteDateFormat?: string
  readOnlySortBy?: NoteSortBy
  byosConfig?: ByosConfig
}

export interface UpdateWorkspaceInput {
  name: string
  id: string
  icon?: WorkspaceIconKey
  accent?: AccentColor
  showNoteDate?: boolean
  noteDateFormat?: string
  focusNoteDateFormat?: string
  readOnlySortBy?: NoteSortBy
  byosConfig?: ByosConfig
}

/**
 * リモート同期対象のワークスペースメタ情報に変更があるかを判定する。
 */
export function hasWorkspaceRemoteMetaChanged(
  prev: WorkspaceMeta,
  next: WorkspaceMeta,
): boolean {
  return (
    prev.name !== next.name ||
    prev.icon !== next.icon ||
    prev.accent !== next.accent ||
    prev.showNoteDate !== next.showNoteDate ||
    prev.noteDateFormat !== next.noteDateFormat ||
    prev.focusNoteDateFormat !== next.focusNoteDateFormat ||
    prev.readOnlySortBy !== next.readOnlySortBy
  )
}

/**
 * 同一リモート接続先を保持したまま同期対象メタ情報のみが変更されたかを判定する。
 * ローカル→リモート切り替えや接続先変更時は初回 pull を妨げないよう false を返す。
 */
export function shouldMarkWorkspaceRemoteMetaPending(
  prev: WorkspaceMeta,
  next: WorkspaceMeta,
): boolean {
  const prevConfig = resolveWorkspaceByosConfig(prev)
  const nextConfig = resolveWorkspaceByosConfig(next)
  if (prevConfig.mode !== 'remote' || nextConfig.mode !== 'remote') {
    return false
  }
  const prevKey = getByosSnapshotKey(prevConfig, getWorkspaceSyncFilePath(prev))
  const nextKey = getByosSnapshotKey(nextConfig, getWorkspaceSyncFilePath(next))
  return prevKey === nextKey && hasWorkspaceRemoteMetaChanged(prev, next)
}

/**
 * 各ワークスペース自身の BYOS 設定を参照し、未同期変更を持つワークスペース ID 一覧を収集する。
 */
export async function collectPendingWorkspaceIds(
  workspaces: WorkspaceMeta[],
  snapshotStore: SnapshotStore,
): Promise<string[]> {
  if (workspaces.length === 0) {
    return []
  }

  const results = await Promise.all(
    workspaces.map(async (ws) => {
      const wsConfig = resolveWorkspaceByosConfig(ws)
      if (wsConfig.mode !== 'remote') {
        return null
      }
      const key = getByosSnapshotKey(wsConfig, getWorkspaceSyncFilePath(ws))
      const record = await snapshotStore.load(key)
      return record?.hasPendingChanges ? ws.id : null
    }),
  )

  return results.filter((id): id is string => id !== null)
}

export function normalizeAndCacheByosConfig(config: ByosConfig): ByosConfig {
  const sanitized = sanitizeByosConfigForSave(config)
  const resolved = resolveReusableS3Credentials(sanitized)
  saveReusableS3Credentials(resolved)
  return resolved
}

export function isWorkspaceRemoteAuthenticated(
  workspace: WorkspaceMeta,
  isRemoteWorkspaceAuthenticated?: (workspace: WorkspaceMeta) => boolean,
): boolean {
  if (isRemoteWorkspaceAuthenticated) {
    return isRemoteWorkspaceAuthenticated(workspace)
  }
  const resolvedConfig = resolveReusableS3Credentials(
    resolveWorkspaceByosConfig(workspace),
  )
  if (resolvedConfig.mode !== 'remote') return false
  return (
    createAuthClient(resolvedConfig.provider).loadSession(resolvedConfig) !==
    null
  )
}

/**
 * 同一リモート接続先で同期対象メタ情報のみが更新され、かつ認証済みの場合に
 * 既存スナップショットへワークスペースメタと未同期フラグを書き戻す。
 */
export async function markWorkspaceSnapshotPendingIfNeeded(params: {
  prev: WorkspaceMeta
  next: WorkspaceMeta
  snapshotStore: SnapshotStore
  isRemoteWorkspaceAuthenticated?: (workspace: WorkspaceMeta) => boolean
}): Promise<void> {
  const isAuthenticated = isWorkspaceRemoteAuthenticated(
    params.next,
    params.isRemoteWorkspaceAuthenticated,
  )
  if (
    !shouldMarkWorkspaceRemoteMetaPending(params.prev, params.next) ||
    !isAuthenticated
  ) {
    return
  }
  const nextConfig = resolveWorkspaceByosConfig(params.next)
  const snapKey = getByosSnapshotKey(
    nextConfig,
    getWorkspaceSyncFilePath(params.next),
  )
  const existingSnapshot = await params.snapshotStore.load(snapKey)
  if (!existingSnapshot) return

  await params.snapshotStore.save(snapKey, {
    ...existingSnapshot,
    workspace: toWorkspaceRemoteMeta(params.next),
    hasPendingChanges: true,
    baseRevision: existingSnapshot.hasPendingChanges
      ? (existingSnapshot.baseRevision ?? existingSnapshot.revision)
      : existingSnapshot.revision,
    updatedAt: new Date().toISOString(),
  })
}

export function buildCreatedWorkspaceMeta(
  input: CreateWorkspaceInput,
  existingWorkspaces: WorkspaceMeta[],
): WorkspaceMeta {
  const name = input.name.trim()
  if (!name) {
    throw createLocalizedError({
      en: 'Please enter a workspace name',
      ja: 'Workspace 名を入力してください',
    })
  }

  const id = input.id?.trim() || generateWorkspaceId()
  const duplicate = existingWorkspaces.find((w) => w.id === id)
  if (duplicate) {
    throw createLocalizedError({
      en: `Workspace "${duplicate.name}" already uses this ID. Delete or switch to it from the Workspaces list.`,
      ja: `この ID はすでに Workspace「${duplicate.name}」で使用されています。Workspaces 一覧から削除または切り替えてください。`,
    })
  }
  const existingIds = existingWorkspaces.map((w) => w.id)
  const idErrorEn = validateWorkspaceId(id, existingIds, undefined, 'en')
  if (idErrorEn) {
    const idErrorJa =
      validateWorkspaceId(id, existingIds, undefined, 'ja') ?? idErrorEn
    throw createLocalizedError({ en: idErrorEn, ja: idErrorJa })
  }

  const displayPrefs = normalizeWorkspaceDisplayPreferences(input)
  const byosConfig = input.byosConfig
    ? normalizeAndCacheByosConfig(input.byosConfig)
    : getLocalDefaultByosConfig()
  return {
    id,
    name,
    syncFilePath: buildWorkspaceFilePath(id),
    updatedAt: new Date().toISOString(),
    ...(input.icon && input.icon !== 'sticky-note' ? { icon: input.icon } : {}),
    ...(isValidAccentColor(input.accent) &&
    input.accent !== DEFAULT_ACCENT_COLOR
      ? { accent: input.accent }
      : {}),
    ...displayPrefs,
    byosConfig,
  }
}

export function buildUpdatedWorkspaceMeta(
  target: WorkspaceMeta,
  input: UpdateWorkspaceInput,
  existingWorkspaces: WorkspaceMeta[],
): WorkspaceMeta {
  const name = input.name.trim()
  if (!name) {
    throw createLocalizedError({
      en: 'Please enter a workspace name',
      ja: 'Workspace 名を入力してください',
    })
  }

  const newId = input.id.trim()
  const existingIds = existingWorkspaces.map((w) => w.id)
  const idErrorEn = validateWorkspaceId(newId, existingIds, target.id, 'en')
  if (idErrorEn) {
    const idErrorJa =
      validateWorkspaceId(newId, existingIds, target.id, 'ja') ?? idErrorEn
    throw createLocalizedError({ en: idErrorEn, ja: idErrorJa })
  }

  const nextByosConfig = input.byosConfig
    ? normalizeAndCacheByosConfig(input.byosConfig)
    : resolveWorkspaceByosConfig(target)
  const newPath = buildWorkspaceFilePath(newId)
  const nextIcon = input.icon !== undefined ? input.icon : target.icon
  const nextAccent = input.accent !== undefined ? input.accent : target.accent
  const displayPrefs = normalizeWorkspaceDisplayPreferences(input)
  return {
    id: newId,
    name,
    syncFilePath: newPath,
    updatedAt: new Date().toISOString(),
    ...(target.remoteMetaSynced ? { remoteMetaSynced: true } : {}),
    ...(nextIcon && nextIcon !== 'sticky-note' ? { icon: nextIcon } : {}),
    ...(isValidAccentColor(nextAccent) && nextAccent !== DEFAULT_ACCENT_COLOR
      ? { accent: nextAccent }
      : {}),
    ...displayPrefs,
    byosConfig: nextByosConfig,
  }
}

/**
 * リモートメタ情報を既存の WorkspaceMeta へマージする。
 * 反映すべき差分がない場合は null を返す。
 */
export function mergeRemoteWorkspaceMeta(
  target: WorkspaceMeta,
  remoteMeta: WorkspaceRemoteMeta,
): WorkspaceMeta | null {
  const displayPrefs = normalizeWorkspaceDisplayPreferences(remoteMeta)
  const nextIcon = remoteMeta.icon
  const nextAccent =
    isValidAccentColor(remoteMeta.accent) &&
    remoteMeta.accent !== DEFAULT_ACCENT_COLOR
      ? remoteMeta.accent
      : undefined
  const updated: WorkspaceMeta = {
    ...target,
    name: remoteMeta.name || target.name,
    remoteMetaSynced: true,
    ...(nextIcon && nextIcon !== 'sticky-note' ? { icon: nextIcon } : {}),
    ...(nextAccent ? { accent: nextAccent } : {}),
    ...displayPrefs,
  }
  if (!nextIcon || nextIcon === 'sticky-note') {
    delete updated.icon
  }
  if (!nextAccent) {
    delete updated.accent
  }
  if (displayPrefs.showNoteDate === undefined) {
    delete updated.showNoteDate
  }
  if (displayPrefs.noteDateFormat === undefined) {
    delete updated.noteDateFormat
  }
  if (displayPrefs.focusNoteDateFormat === undefined) {
    delete updated.focusNoteDateFormat
  }
  if (displayPrefs.readOnlySortBy === undefined) {
    delete updated.readOnlySortBy
  }

  if (
    target.remoteMetaSynced === true &&
    target.name === updated.name &&
    target.icon === updated.icon &&
    target.accent === updated.accent &&
    target.showNoteDate === updated.showNoteDate &&
    target.noteDateFormat === updated.noteDateFormat &&
    target.focusNoteDateFormat === updated.focusNoteDateFormat &&
    target.readOnlySortBy === updated.readOnlySortBy
  ) {
    return null
  }

  return updated
}
