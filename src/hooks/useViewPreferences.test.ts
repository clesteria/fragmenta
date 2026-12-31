import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_WORKSPACE_PREFS,
  getWorkspacePrefsStorageKey,
  isNoteSortBy,
  loadWorkspacePrefs,
  migrateWorkspacePrefs,
  removeWorkspacePrefs,
  saveWorkspacePrefs,
  updateWorkspacePrefs,
} from './useViewPreferences'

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

describe('useViewPreferences helpers', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('isNoteSortBy', () => {
    it('有効なソート種別のみ true を返す', () => {
      expect(isNoteSortBy('updated_at_desc')).toBe(true)
      expect(isNoteSortBy('updated_at_asc')).toBe(true)
      expect(isNoteSortBy('created_at_desc')).toBe(true)
      expect(isNoteSortBy('created_at_asc')).toBe(true)
      expect(isNoteSortBy('custom')).toBe(true)
      expect(isNoteSortBy('invalid')).toBe(false)
      expect(isNoteSortBy(null)).toBe(false)
      expect(isNoteSortBy(123)).toBe(false)
    })
  })

  describe('workspacePrefs persistence', () => {
    it('未保存時はデフォルトのワークスペース設定へフォールバックする', () => {
      expect(loadWorkspacePrefs('ws-default')).toEqual(DEFAULT_WORKSPACE_PREFS)
    })

    it('破損 JSON や不正なフィールドは項目単位でデフォルトへフォールバックする', () => {
      const key = getWorkspacePrefsStorageKey('ws-default')

      localStorage.setItem(key, '{broken')
      expect(loadWorkspacePrefs('ws-default')).toEqual(DEFAULT_WORKSPACE_PREFS)

      localStorage.setItem(key, 'null')
      expect(loadWorkspacePrefs('ws-default')).toEqual(DEFAULT_WORKSPACE_PREFS)

      localStorage.setItem(
        key,
        JSON.stringify({
          sortBy: 'unknown_sort',
          bundleChains: 'invalid',
          layoutMode: 'grid',
          autoSync: 'off',
        }),
      )
      expect(loadWorkspacePrefs('ws-default')).toEqual(DEFAULT_WORKSPACE_PREFS)

      localStorage.setItem(
        key,
        JSON.stringify({
          sortBy: 'created_at_asc',
          bundleChains: 'invalid',
          layoutMode: 'single',
          autoSync: false,
        }),
      )
      expect(loadWorkspacePrefs('ws-default')).toEqual({
        sortBy: 'created_at_asc',
        bundleChains: true,
        layoutMode: 'single',
        autoSync: false,
      })
    })

    it('ワークスペース ID ごとに設定を独立して保持し、部分更新できる', () => {
      saveWorkspacePrefs('ws-a', {
        sortBy: 'created_at_asc',
        bundleChains: false,
        layoutMode: 'single',
        autoSync: false,
      })
      expect(loadWorkspacePrefs('ws-a')).toEqual({
        sortBy: 'created_at_asc',
        bundleChains: false,
        layoutMode: 'single',
        autoSync: false,
      })
      expect(loadWorkspacePrefs('ws-b')).toEqual(DEFAULT_WORKSPACE_PREFS)

      const updated = updateWorkspacePrefs('ws-a', { layoutMode: 'masonry' })
      expect(updated).toEqual({
        sortBy: 'created_at_asc',
        bundleChains: false,
        layoutMode: 'masonry',
        autoSync: false,
      })
      expect(loadWorkspacePrefs('ws-a')).toEqual(updated)
    })

    it('localStorage が例外を投げる環境でも安全にフォールバックする', () => {
      vi.stubGlobal('localStorage', {
        getItem() {
          throw new Error('storage disabled')
        },
        setItem() {
          throw new Error('storage disabled')
        },
        removeItem() {
          throw new Error('storage disabled')
        },
      })

      expect(loadWorkspacePrefs('ws-default')).toEqual(DEFAULT_WORKSPACE_PREFS)
      expect(() =>
        saveWorkspacePrefs('ws-default', DEFAULT_WORKSPACE_PREFS),
      ).not.toThrow()
      expect(() => removeWorkspacePrefs('ws-default')).not.toThrow()
      expect(() => migrateWorkspacePrefs('ws-old', 'ws-new')).not.toThrow()
    })
  })

  describe('removeWorkspacePrefs / migrateWorkspacePrefs', () => {
    it('removeWorkspacePrefs は指定 ID の設定を削除する', () => {
      saveWorkspacePrefs('ws-del', {
        ...DEFAULT_WORKSPACE_PREFS,
        sortBy: 'created_at_asc',
      })
      const key = getWorkspacePrefsStorageKey('ws-del')
      expect(localStorage.getItem(key)).not.toBeNull()

      removeWorkspacePrefs('ws-del')
      expect(localStorage.getItem(key)).toBeNull()
    })

    it('migrateWorkspacePrefs は旧 ID キーの内容を新 ID キーへ移動し旧キーを削除する', () => {
      const customPrefs = {
        sortBy: 'custom' as const,
        bundleChains: false,
        layoutMode: 'single' as const,
        autoSync: false,
      }
      saveWorkspacePrefs('ws-old', customPrefs)

      migrateWorkspacePrefs('ws-old', 'ws-new')

      expect(localStorage.getItem(getWorkspacePrefsStorageKey('ws-old'))).toBe(
        null,
      )
      expect(loadWorkspacePrefs('ws-new')).toEqual(customPrefs)
    })
  })
})
