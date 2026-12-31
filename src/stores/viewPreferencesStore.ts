import { createEffect, createMemo, createSignal, type Accessor } from 'solid-js'
import {
  loadWorkspacePrefs,
  saveWorkspacePrefs,
  updateWorkspacePrefs,
  type SortPrefs,
  type WorkspacePrefs,
} from '../hooks/useViewPreferences'
import type { LayoutMode } from '../types'

/**
 * ワークスペース単位のソート・連結表示・レイアウト・自動同期の永続化を管理するストア。
 */
export function createViewPreferencesStore(workspaceId: Accessor<string>) {
  const [prefs, setPrefs] = createSignal<WorkspacePrefs>(
    loadWorkspacePrefs(workspaceId()),
  )
  const [prefsRevision, setPrefsRevision] = createSignal(0)
  let prevWorkspaceId = workspaceId()

  createEffect(workspaceId, (currentId) => {
    if (prevWorkspaceId !== currentId) {
      prevWorkspaceId = currentId
      setPrefs(loadWorkspacePrefs(currentId))
    }
  })

  const bumpRevision = () => setPrefsRevision((rev) => rev + 1)

  const sortPrefs = createMemo<SortPrefs>(() => ({
    sortBy: prefs().sortBy,
  }))
  const bundleChains = () => prefs().bundleChains
  const layoutMode = () => prefs().layoutMode
  const autoSync = () => prefs().autoSync

  const updateActivePrefs = (patch: Partial<WorkspacePrefs>) => {
    const activeId = workspaceId()
    setPrefs((prev) => {
      const next = { ...prev, ...patch }
      saveWorkspacePrefs(activeId, next)
      return next
    })
    bumpRevision()
  }

  const updateSortPrefs = (patch: Partial<SortPrefs>) => {
    updateActivePrefs(patch)
  }

  const toggleBundleChains = () => {
    updateActivePrefs({ bundleChains: !prefs().bundleChains })
  }

  const changeLayoutMode = (mode: LayoutMode) => {
    updateActivePrefs({ layoutMode: mode })
  }

  const toggleLayoutMode = () => {
    updateActivePrefs({
      layoutMode: prefs().layoutMode === 'masonry' ? 'single' : 'masonry',
    })
  }

  const setAutoSync = (enabled: boolean) => {
    updateActivePrefs({ autoSync: enabled })
  }

  const toggleAutoSync = () => {
    updateActivePrefs({ autoSync: !prefs().autoSync })
  }

  const getWorkspaceAutoSync = (targetWorkspaceId: string): boolean => {
    prefsRevision()
    if (targetWorkspaceId === workspaceId()) {
      return prefs().autoSync
    }
    return loadWorkspacePrefs(targetWorkspaceId).autoSync
  }

  const setWorkspaceAutoSync = (
    targetWorkspaceId: string,
    enabled: boolean,
  ) => {
    if (targetWorkspaceId === workspaceId()) {
      setAutoSync(enabled)
      return
    }
    updateWorkspacePrefs(targetWorkspaceId, { autoSync: enabled })
    bumpRevision()
  }

  const reloadFromStorage = () => {
    setPrefs(loadWorkspacePrefs(workspaceId()))
    bumpRevision()
  }

  return {
    prefs,
    sortPrefs,
    bundleChains,
    layoutMode,
    autoSync,
    updateSortPrefs,
    toggleBundleChains,
    changeLayoutMode,
    toggleLayoutMode,
    setAutoSync,
    toggleAutoSync,
    getWorkspaceAutoSync,
    setWorkspaceAutoSync,
    reloadFromStorage,
  }
}

export type ViewPreferencesStore = ReturnType<typeof createViewPreferencesStore>
