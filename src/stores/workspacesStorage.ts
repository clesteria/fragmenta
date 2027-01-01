import {
  getLocalDefaultByosConfig,
  isSameByosRemoteTarget,
  resolveWorkspaceByosConfig,
  type ByosConfig,
} from '../byos'
import {
  buildWorkspaceFilePath,
  createLocalizedError,
  resolveRuntimeLocale,
} from '../domain'
import { getDemoWorkspaces, getInitialWorkspaces } from '../repositories'
import { kvStore } from '../storage/kvStore'
import type { WorkspaceMeta } from '../types'

export const LOCAL_WORKSPACES_KEY = 'fragmenta_workspaces_v1'
export const LOCAL_ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'

export function createWorkspaceStorageErrorMessage(): string {
  return createLocalizedError({
    en: 'Failed to save workspace settings to browser storage. Changes will only be kept in memory for this session.',
    ja: 'ブラウザストレージへの Workspace 設定の保存に失敗しました。変更はこのセッション中のみメモリ上に保持されます。',
  }).message
}

export function createFallbackWorkspace(
  byosConfig?: ByosConfig,
  workspaceId = 'default',
): WorkspaceMeta {
  return {
    id: workspaceId,
    name: 'Default',
    syncFilePath: buildWorkspaceFilePath(workspaceId),
    updatedAt: new Date().toISOString(),
    byosConfig: byosConfig ?? getLocalDefaultByosConfig(),
  }
}

export function readLocalWorkspaces(
  publicWorkspaceConfig?: ByosConfig | null,
  publicWorkspaceId = 'default',
  onWriteError?: () => void,
  skipWrite = false,
): WorkspaceMeta[] {
  let raw: string | null = null
  try {
    raw = kvStore.getItem(LOCAL_WORKSPACES_KEY)
  } catch {
    // 読み取り失敗時はフォールバックで初期化する
  }
  if (!raw) {
    const baseWorkspaces =
      import.meta.env.VITE_IS_DEMO === 'true'
        ? getDemoWorkspaces(resolveRuntimeLocale())
        : getInitialWorkspaces(resolveRuntimeLocale())
    const initialWorkspaces = publicWorkspaceConfig
      ? [createFallbackWorkspace(publicWorkspaceConfig, publicWorkspaceId)]
      : baseWorkspaces.map((ws) => ({
          ...ws,
          byosConfig: resolveWorkspaceByosConfig(ws),
        }))
    if (!skipWrite) {
      try {
        kvStore.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(initialWorkspaces))
      } catch {
        onWriteError?.()
      }
    }
    return initialWorkspaces
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed) && parsed.length > 0) {
      return (parsed as WorkspaceMeta[]).map((ws) => ({
        ...ws,
        byosConfig: resolveWorkspaceByosConfig(ws),
      }))
    }
  } catch {
    // 破損時は初期データ（デモビルド時はサンプルデータ）で再初期化する
  }
  const baseFallbackWorkspaces =
    import.meta.env.VITE_IS_DEMO === 'true'
      ? getDemoWorkspaces(resolveRuntimeLocale())
      : getInitialWorkspaces(resolveRuntimeLocale())
  const fallbackWorkspaces = publicWorkspaceConfig
    ? [createFallbackWorkspace(publicWorkspaceConfig, publicWorkspaceId)]
    : baseFallbackWorkspaces.map((ws) => ({
        ...ws,
        byosConfig: resolveWorkspaceByosConfig(ws),
      }))
  if (!skipWrite) {
    try {
      kvStore.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(fallbackWorkspaces))
    } catch {
      onWriteError?.()
    }
  }
  return fallbackWorkspaces
}

export function writeLocalWorkspaces(list: WorkspaceMeta[]): boolean {
  try {
    kvStore.setItem(LOCAL_WORKSPACES_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

/**
 * 公開環境設定がある場合、一覧に公開ワークスペースが含まれていなければ先頭へ補完する。
 */
export function ensurePublicWorkspaceInList(
  list: WorkspaceMeta[],
  publicWorkspaceConfig?: ByosConfig | null,
  publicWorkspaceId = 'default',
): WorkspaceMeta[] {
  if (!publicWorkspaceConfig) return list
  const hasPublic = list.some(
    (ws) =>
      ws.id === publicWorkspaceId ||
      isSameByosRemoteTarget(
        resolveWorkspaceByosConfig(ws),
        publicWorkspaceConfig,
      ),
  )
  if (hasPublic) return list
  return [
    createFallbackWorkspace(publicWorkspaceConfig, publicWorkspaceId),
    ...list,
  ]
}

export function findPublicWorkspace(
  list: WorkspaceMeta[],
  publicWorkspaceConfig?: ByosConfig | null,
  publicWorkspaceId = 'default',
): WorkspaceMeta {
  if (publicWorkspaceConfig) {
    const matched =
      list.find((ws) =>
        isSameByosRemoteTarget(
          resolveWorkspaceByosConfig(ws),
          publicWorkspaceConfig,
        ),
      ) ?? list.find((ws) => ws.id === publicWorkspaceId)
    if (matched) return matched
  }
  return (
    list.find((ws) => ws.id === publicWorkspaceId) ??
    list[0] ??
    createFallbackWorkspace(
      publicWorkspaceConfig ?? undefined,
      publicWorkspaceId,
    )
  )
}

export function readActiveWorkspaceId(
  storageKey: string,
  list: WorkspaceMeta[],
  onWriteError?: () => void,
  skipWrite = false,
): string {
  let saved: string | null = null
  try {
    saved = kvStore.getItem(storageKey)
  } catch {
    // 読み取り失敗時は先頭ワークスペースへフォールバックする
  }
  if (saved && list.some((w) => w.id === saved)) {
    return saved
  }
  const fallbackId = list[0]?.id ?? 'default'
  if (!skipWrite) {
    try {
      kvStore.setItem(storageKey, fallbackId)
    } catch {
      onWriteError?.()
    }
  }
  return fallbackId
}
