import { useCallback, useEffect, useRef, useState } from 'react'
import type { ByosConfig } from '../byos'
import { isValidNoteSortBy } from '../domain'
import type { LayoutMode, NoteSortBy } from '../types'

const BUNDLE_CHAINS_STORAGE_KEY = 'fragmenta_bundle_chains_v1'
const LAYOUT_STORAGE_KEY = 'fragmenta_layout_v1'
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

/**
 * 値が有効な NoteSortBy かどうかを判定する型ガード。
 */
export const isNoteSortBy = isValidNoteSortBy

/**
 * 現在の接続モードとワークスペースに応じたソート設定のスコープキーを返す。
 */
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

/**
 * 指定スコープのソート設定を localStorage から読み込む。
 * 未保存・破損値・ストレージ利用不可時はデフォルト値へフォールバックする。
 */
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

/**
 * 指定スコープのソート設定を localStorage へ保存する。
 */
export function saveSortPrefs(scopeKey: string, prefs: SortPrefs): void {
  try {
    localStorage.setItem(getSortPrefsStorageKey(scopeKey), JSON.stringify(prefs))
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

/**
 * 指定スコープのソート設定を localStorage から削除する。
 */
export function removeSortPrefs(scopeKey: string): void {
  try {
    localStorage.removeItem(getSortPrefsStorageKey(scopeKey))
  } catch {
    // ストレージ削除不可時は無視する
  }
}

/**
 * チェーン連結表示設定を localStorage から読み込む。既定値は true。
 */
export function loadBundleChainsPref(): boolean {
  try {
    const raw = localStorage.getItem(BUNDLE_CHAINS_STORAGE_KEY)
    if (raw === 'false') return false
    return true
  } catch {
    return true
  }
}

/**
 * チェーン連結表示設定を localStorage へ保存する。
 */
export function saveBundleChainsPref(bundleChains: boolean): void {
  try {
    localStorage.setItem(BUNDLE_CHAINS_STORAGE_KEY, String(bundleChains))
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

/**
 * レイアウトモードを localStorage から読み込む。既定値は masonry。
 */
export function loadLayoutModePref(): LayoutMode {
  try {
    const saved = localStorage.getItem(LAYOUT_STORAGE_KEY)
    return saved === 'single' ? 'single' : 'masonry'
  } catch {
    return 'masonry'
  }
}

/**
 * レイアウトモードを localStorage へ保存する。
 */
export function saveLayoutModePref(mode: LayoutMode): void {
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, mode)
  } catch {
    // ストレージ書き込み不可時は状態のみ保持する
  }
}

/**
 * ワークスペース別のソート設定・連結表示設定・レイアウトモードの永続化を管理するフック。
 */
export function useViewPreferences(sortScopeKey: string) {
  const [sortPrefs, setSortPrefs] = useState<SortPrefs>(() =>
    loadSortPrefs(sortScopeKey),
  )
  const prevScopeKeyRef = useRef(sortScopeKey)

  useEffect(() => {
    if (prevScopeKeyRef.current !== sortScopeKey) {
      prevScopeKeyRef.current = sortScopeKey
      setSortPrefs(loadSortPrefs(sortScopeKey))
    }
  }, [sortScopeKey])

  const [bundleChains, setBundleChains] = useState<boolean>(() =>
    loadBundleChainsPref(),
  )
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() =>
    loadLayoutModePref(),
  )

  const updateSortPrefs = useCallback(
    (patch: Partial<SortPrefs>) => {
      setSortPrefs((prev) => {
        const next = { ...prev, ...patch }
        saveSortPrefs(sortScopeKey, next)
        return next
      })
    },
    [sortScopeKey],
  )

  const toggleBundleChains = useCallback(() => {
    setBundleChains((prev) => {
      const next = !prev
      saveBundleChainsPref(next)
      return next
    })
  }, [])

  const changeLayoutMode = useCallback((mode: LayoutMode) => {
    setLayoutMode(mode)
    saveLayoutModePref(mode)
  }, [])

  const toggleLayoutMode = useCallback(() => {
    setLayoutMode((prev) => {
      const next: LayoutMode = prev === 'masonry' ? 'single' : 'masonry'
      saveLayoutModePref(next)
      return next
    })
  }, [])

  return {
    sortPrefs,
    updateSortPrefs,
    bundleChains,
    toggleBundleChains,
    layoutMode,
    changeLayoutMode,
    toggleLayoutMode,
  }
}
