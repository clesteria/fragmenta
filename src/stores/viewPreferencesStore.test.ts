import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  loadWorkspacePrefs,
  saveWorkspacePrefs,
} from '../hooks/useViewPreferences'
import { createViewPreferencesStore } from './viewPreferencesStore'

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
  }
}

describe('createViewPreferencesStore', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ワークスペース切替で全表示・同期設定が再読み込みされる', () => {
    saveWorkspacePrefs('ws-a', {
      sortBy: 'created_at_asc',
      bundleChains: false,
      layoutMode: 'single',
      autoSync: false,
    })
    saveWorkspacePrefs('ws-b', {
      sortBy: 'custom',
      bundleChains: true,
      layoutMode: 'masonry',
      autoSync: true,
    })

    const [activeId, setActiveId] = createSignal('ws-a')
    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createViewPreferencesStore(activeId)
    })

    try {
      expect(store.sortPrefs()).toEqual({ sortBy: 'created_at_asc' })
      expect(store.bundleChains()).toBe(false)
      expect(store.layoutMode()).toBe('single')
      expect(store.autoSync()).toBe(false)

      setActiveId('ws-b')
      flush()

      expect(store.sortPrefs()).toEqual({ sortBy: 'custom' })
      expect(store.bundleChains()).toBe(true)
      expect(store.layoutMode()).toBe('masonry')
      expect(store.autoSync()).toBe(true)
    } finally {
      dispose()
    }
  })

  it('非アクティブ WS の autoSync 更新はアクティブ WS の状態に影響しない', () => {
    const activeId = () => 'ws-a'
    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createViewPreferencesStore(activeId)
    })

    try {
      expect(store.autoSync()).toBe(true)
      expect(store.getWorkspaceAutoSync('ws-b')).toBe(true)

      store.setWorkspaceAutoSync('ws-b', false)
      flush()

      expect(store.autoSync()).toBe(true)
      expect(store.getWorkspaceAutoSync('ws-b')).toBe(false)
      expect(loadWorkspacePrefs('ws-b').autoSync).toBe(false)
      expect(loadWorkspacePrefs('ws-a').autoSync).toBe(true)

      store.setWorkspaceAutoSync('ws-a', false)
      flush()

      expect(store.autoSync()).toBe(false)
      expect(loadWorkspacePrefs('ws-a').autoSync).toBe(false)
    } finally {
      dispose()
    }
  })

  it('reloadFromStorage で外部変更された表示設定を書き戻しなしで再読込する', () => {
    saveWorkspacePrefs('ws-a', {
      sortBy: 'created_at_asc',
      bundleChains: true,
      layoutMode: 'masonry',
      autoSync: true,
    })

    const activeId = () => 'ws-a'
    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createViewPreferencesStore(activeId)
    })

    try {
      const setItemSpy = vi.spyOn(localStorage, 'setItem')
      localStorage.setItem(
        'fragmenta_workspace_prefs_ws-a_v1',
        JSON.stringify({
          sortBy: 'created_at_asc',
          bundleChains: false,
          layoutMode: 'single',
          autoSync: true,
        }),
      )
      setItemSpy.mockClear()

      store.reloadFromStorage()
      flush()

      expect(store.bundleChains()).toBe(false)
      expect(store.layoutMode()).toBe('single')
      expect(setItemSpy).not.toHaveBeenCalled()
    } finally {
      dispose()
    }
  })

  it('toggleBundleChains / changeLayoutMode / toggleLayoutMode / toggleAutoSync がアクティブ WS を更新して永続化する', () => {
    const activeId = () => 'ws-ops'
    let dispose!: () => void
    const store = createRoot((d) => {
      dispose = d
      return createViewPreferencesStore(activeId)
    })

    try {
      expect(store.bundleChains()).toBe(true)
      expect(store.layoutMode()).toBe('masonry')
      expect(store.autoSync()).toBe(true)
      expect(store.getWorkspaceAutoSync('ws-ops')).toBe(true)

      store.toggleBundleChains()
      flush()
      expect(store.bundleChains()).toBe(false)
      expect(loadWorkspacePrefs('ws-ops').bundleChains).toBe(false)

      store.changeLayoutMode('single')
      flush()
      expect(store.layoutMode()).toBe('single')
      expect(loadWorkspacePrefs('ws-ops').layoutMode).toBe('single')

      store.toggleLayoutMode()
      flush()
      expect(store.layoutMode()).toBe('masonry')
      store.toggleLayoutMode()
      flush()
      expect(store.layoutMode()).toBe('single')

      store.toggleAutoSync()
      flush()
      expect(store.autoSync()).toBe(false)
      expect(store.getWorkspaceAutoSync('ws-ops')).toBe(false)
      expect(loadWorkspacePrefs('ws-ops').autoSync).toBe(false)

      store.updateSortPrefs({ sortBy: 'custom' })
      flush()
      expect(store.sortPrefs()).toEqual({ sortBy: 'custom' })
      expect(loadWorkspacePrefs('ws-ops').sortBy).toBe('custom')
    } finally {
      dispose()
    }
  })
})
