import type { ByosConfig } from '../byos'
import { isValidNoteSortBy } from '../domain'
import type { LayoutMode, NoteSortBy } from '../types'

const BUNDLE_CHAINS_STORAGE_KEY = 'fragmenta_bundle_chains_v1'
const LAYOUT_STORAGE_KEY = 'fragmenta_layout_v1'
const AUTO_SYNC_STORAGE_KEY = 'fragmenta_s3_auto_sync_v1'
const SORT_PREFS_STORAGE_KEY_PREFIX = 'fragmenta_sort_prefs_'
const SORT_PREFS_STORAGE_KEY_SUFFIX = '_v1'

export interface SortPrefs {
  pinned: NoteSortBy
  normal: NoteSortBy
}

const DEFAULT_SORT_PREFS: SortPrefs = {
  pinned: 'updated_at_desc',
  normal: 'updated_at_desc',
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
    const raw = localStorage.getItem(getSortPrefsStorageKey(scopeKey))
    if (!raw) return { ...DEFAULT_SORT_PREFS }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_SORT_PREFS }
    }
    const record = parsed as Partial<SortPrefs>
    return {
      pinned: isNoteSortBy(record.pinned)
        ? record.pinned
        : DEFAULT_SORT_PREFS.pinned,
      normal: isNoteSortBy(record.normal)
        ? record.normal
        : DEFAULT_SORT_PREFS.normal,
    }
  } catch {
    return { ...DEFAULT_SORT_PREFS }
  }
}

export function saveSortPrefs(scopeKey: string, prefs: SortPrefs): void {
  try {
    localStorage.setItem(
      getSortPrefsStorageKey(scopeKey),
      JSON.stringify(prefs),
    )
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

export function removeSortPrefs(scopeKey: string): void {
  try {
    localStorage.removeItem(getSortPrefsStorageKey(scopeKey))
  } catch {
    // ストレージ削除不可時は無視する
  }
}

export function loadBundleChainsPref(): boolean {
  try {
    const raw = localStorage.getItem(BUNDLE_CHAINS_STORAGE_KEY)
    if (raw === 'false') return false
    return true
  } catch {
    return true
  }
}

export function saveBundleChainsPref(bundleChains: boolean): void {
  try {
    localStorage.setItem(BUNDLE_CHAINS_STORAGE_KEY, String(bundleChains))
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

export function loadLayoutModePref(): LayoutMode {
  try {
    const saved = localStorage.getItem(LAYOUT_STORAGE_KEY)
    return saved === 'single' ? 'single' : 'masonry'
  } catch {
    return 'masonry'
  }
}

export function saveLayoutModePref(mode: LayoutMode): void {
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, mode)
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

export function loadAutoSyncPref(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_SYNC_STORAGE_KEY)
    if (raw === 'false') return false
    return true
  } catch {
    return true
  }
}

export function saveAutoSyncPref(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_SYNC_STORAGE_KEY, String(enabled))
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}
