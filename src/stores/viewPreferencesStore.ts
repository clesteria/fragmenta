import { createEffect, createSignal, type Accessor } from 'solid-js'
import {
  loadBundleChainsPref,
  loadLayoutModePref,
  loadSortPrefs,
  saveBundleChainsPref,
  saveLayoutModePref,
  saveSortPrefs,
  type SortPrefs,
} from '../hooks/useViewPreferences'
import type { LayoutMode } from '../types'

/**
 * ワークスペース別のソート設定・連結表示設定・レイアウトモードの永続化を管理するストア。
 */
export function createViewPreferencesStore(sortScopeKey: Accessor<string>) {
  const [sortPrefs, setSortPrefs] = createSignal<SortPrefs>(
    loadSortPrefs(sortScopeKey()),
  )
  let prevScopeKey = sortScopeKey()

  createEffect(() => {
    const currentKey = sortScopeKey()
    if (prevScopeKey !== currentKey) {
      prevScopeKey = currentKey
      setSortPrefs(loadSortPrefs(currentKey))
    }
  })

  const [bundleChains, setBundleChains] = createSignal<boolean>(
    loadBundleChainsPref(),
  )
  const [layoutMode, setLayoutMode] = createSignal<LayoutMode>(
    loadLayoutModePref(),
  )

  const updateSortPrefs = (patch: Partial<SortPrefs>) => {
    setSortPrefs((prev) => {
      const next = { ...prev, ...patch }
      saveSortPrefs(sortScopeKey(), next)
      return next
    })
  }

  const toggleBundleChains = () => {
    setBundleChains((prev) => {
      const next = !prev
      saveBundleChainsPref(next)
      return next
    })
  }

  const changeLayoutMode = (mode: LayoutMode) => {
    setLayoutMode(mode)
    saveLayoutModePref(mode)
  }

  const toggleLayoutMode = () => {
    setLayoutMode((prev) => {
      const next = prev === 'masonry' ? 'single' : 'masonry'
      saveLayoutModePref(next)
      return next
    })
  }

  return {
    sortPrefs,
    bundleChains,
    layoutMode,
    updateSortPrefs,
    toggleBundleChains,
    changeLayoutMode,
    toggleLayoutMode,
  }
}

export type ViewPreferencesStore = ReturnType<typeof createViewPreferencesStore>
