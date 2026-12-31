import { isValidNoteSortBy } from '../domain'
import { kvStore } from '../storage/kvStore'
import type { LayoutMode, NoteSortBy } from '../types'

const WORKSPACE_PREFS_STORAGE_KEY_PREFIX = 'fragmenta_workspace_prefs_'
const WORKSPACE_PREFS_STORAGE_KEY_SUFFIX = '_v1'

export interface SortPrefs {
  sortBy: NoteSortBy
}

export interface WorkspacePrefs {
  sortBy: NoteSortBy
  bundleChains: boolean
  layoutMode: LayoutMode
  autoSync: boolean
}

export const DEFAULT_WORKSPACE_PREFS: WorkspacePrefs = {
  sortBy: 'updated_at_desc',
  bundleChains: true,
  layoutMode: 'masonry',
  autoSync: true,
}

export const isNoteSortBy = isValidNoteSortBy

export function getWorkspacePrefsStorageKey(workspaceId: string): string {
  return `${WORKSPACE_PREFS_STORAGE_KEY_PREFIX}${workspaceId}${WORKSPACE_PREFS_STORAGE_KEY_SUFFIX}`
}

export function loadWorkspacePrefs(workspaceId: string): WorkspacePrefs {
  try {
    const raw = kvStore.getItem(getWorkspacePrefsStorageKey(workspaceId))
    if (!raw) return { ...DEFAULT_WORKSPACE_PREFS }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_WORKSPACE_PREFS }
    }
    const record = parsed as Partial<WorkspacePrefs>
    return {
      sortBy: isNoteSortBy(record.sortBy)
        ? record.sortBy
        : DEFAULT_WORKSPACE_PREFS.sortBy,
      bundleChains:
        typeof record.bundleChains === 'boolean'
          ? record.bundleChains
          : DEFAULT_WORKSPACE_PREFS.bundleChains,
      layoutMode:
        record.layoutMode === 'single' || record.layoutMode === 'masonry'
          ? record.layoutMode
          : DEFAULT_WORKSPACE_PREFS.layoutMode,
      autoSync:
        typeof record.autoSync === 'boolean'
          ? record.autoSync
          : DEFAULT_WORKSPACE_PREFS.autoSync,
    }
  } catch {
    return { ...DEFAULT_WORKSPACE_PREFS }
  }
}

export function saveWorkspacePrefs(
  workspaceId: string,
  prefs: WorkspacePrefs,
): void {
  try {
    kvStore.setItem(
      getWorkspacePrefsStorageKey(workspaceId),
      JSON.stringify(prefs),
    )
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

export function updateWorkspacePrefs(
  workspaceId: string,
  patch: Partial<WorkspacePrefs>,
): WorkspacePrefs {
  const next: WorkspacePrefs = {
    ...loadWorkspacePrefs(workspaceId),
    ...patch,
  }
  saveWorkspacePrefs(workspaceId, next)
  return next
}

export function removeWorkspacePrefs(workspaceId: string): void {
  try {
    kvStore.removeItem(getWorkspacePrefsStorageKey(workspaceId))
  } catch {
    // ストレージ削除不可時は無視する
  }
}

export function migrateWorkspacePrefs(
  oldWorkspaceId: string,
  newWorkspaceId: string,
): void {
  if (!oldWorkspaceId || !newWorkspaceId || oldWorkspaceId === newWorkspaceId) {
    return
  }
  try {
    const oldKey = getWorkspacePrefsStorageKey(oldWorkspaceId)
    const raw = kvStore.getItem(oldKey)
    if (raw !== null) {
      kvStore.setItem(getWorkspacePrefsStorageKey(newWorkspaceId), raw)
      kvStore.removeItem(oldKey)
    }
  } catch {
    // ストレージ操作不可時は無視する
  }
}
