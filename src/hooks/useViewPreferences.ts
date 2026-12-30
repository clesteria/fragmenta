import type { ByosConfig } from '../byos'
import { isValidNoteSortBy } from '../domain'
import { kvStore } from '../storage/kvStore'
import type { LayoutMode, NoteSortBy } from '../types'

const BUNDLE_CHAINS_STORAGE_KEY = 'fragmenta_bundle_chains_v1'
const LAYOUT_STORAGE_KEY = 'fragmenta_layout_v1'
const AUTO_SYNC_STORAGE_KEY = 'fragmenta_s3_auto_sync_v1'
const SORT_PREFS_STORAGE_KEY_PREFIX = 'fragmenta_sort_prefs_'
const SORT_PREFS_STORAGE_KEY_SUFFIX = '_v1'

export interface SortPrefs {
  sortBy: NoteSortBy
}

const DEFAULT_SORT_PREFS: SortPrefs = {
  sortBy: 'updated_at_desc',
}

export const isNoteSortBy = isValidNoteSortBy

export function resolveSortScopeKey(
  byosMode: ByosConfig['mode'],
  workspace: { id: string; syncFilePath: string },
): string {
  return byosMode === 'remote'
    ? `byos_${workspace.syncFilePath}`
    : `local_${workspace.id}`
}

function getSortPrefsStorageKey(scopeKey: string): string {
  return `${SORT_PREFS_STORAGE_KEY_PREFIX}${scopeKey}${SORT_PREFS_STORAGE_KEY_SUFFIX}`
}

export function loadSortPrefs(scopeKey: string): SortPrefs {
  try {
    const raw = kvStore.getItem(getSortPrefsStorageKey(scopeKey))
    if (!raw) return { ...DEFAULT_SORT_PREFS }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_SORT_PREFS }
    }
    const record = parsed as Partial<SortPrefs>
    return {
      sortBy: isNoteSortBy(record.sortBy)
        ? record.sortBy
        : DEFAULT_SORT_PREFS.sortBy,
    }
  } catch {
    return { ...DEFAULT_SORT_PREFS }
  }
}

export function saveSortPrefs(scopeKey: string, prefs: SortPrefs): void {
  try {
    kvStore.setItem(getSortPrefsStorageKey(scopeKey), JSON.stringify(prefs))
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

export function removeSortPrefs(scopeKey: string): void {
  try {
    kvStore.removeItem(getSortPrefsStorageKey(scopeKey))
  } catch {
    // ストレージ削除不可時は無視する
  }
}

export function loadBundleChainsPref(): boolean {
  try {
    const raw = kvStore.getItem(BUNDLE_CHAINS_STORAGE_KEY)
    if (raw === 'false') return false
    return true
  } catch {
    return true
  }
}

export function saveBundleChainsPref(bundleChains: boolean): void {
  try {
    kvStore.setItem(BUNDLE_CHAINS_STORAGE_KEY, String(bundleChains))
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

export function loadLayoutModePref(): LayoutMode {
  try {
    const saved = kvStore.getItem(LAYOUT_STORAGE_KEY)
    return saved === 'single' ? 'single' : 'masonry'
  } catch {
    return 'masonry'
  }
}

export function saveLayoutModePref(mode: LayoutMode): void {
  try {
    kvStore.setItem(LAYOUT_STORAGE_KEY, mode)
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

export function loadAutoSyncPref(): boolean {
  try {
    const raw = kvStore.getItem(AUTO_SYNC_STORAGE_KEY)
    if (raw === 'false') return false
    return true
  } catch {
    return true
  }
}

export function saveAutoSyncPref(enabled: boolean): void {
  try {
    kvStore.setItem(AUTO_SYNC_STORAGE_KEY, String(enabled))
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}
