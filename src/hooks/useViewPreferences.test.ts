import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  isNoteSortBy,
  loadAutoSyncPref,
  loadBundleChainsPref,
  loadLayoutModePref,
  loadSortPrefs,
  removeSortPrefs,
  resolveSortScopeKey,
  saveAutoSyncPref,
  saveBundleChainsPref,
  saveLayoutModePref,
  saveSortPrefs,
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

  describe('resolveSortScopeKey', () => {
    it('local / remote モードに応じてスコープキーを切り替える', () => {
      const workspace = { id: 'ws-1', syncFilePath: 'data/ws-1.json' }
      expect(resolveSortScopeKey('local', workspace)).toBe('local_ws-1')
      expect(resolveSortScopeKey('remote', workspace)).toBe(
        'byos_data/ws-1.json',
      )
    })
  })

  describe('sortPrefs persistence', () => {
    it('未保存時はデフォルトのソート設定へフォールバックする', () => {
      expect(loadSortPrefs('local_default')).toEqual({
        pinned: 'updated_at_desc',
        normal: 'updated_at_desc',
      })
    })

    it('破損 JSON や不正な値が含まれる場合はデフォルトへフォールバックする', () => {
      localStorage.setItem('fragmenta_sort_prefs_local_default_v1', '{broken')
      expect(loadSortPrefs('local_default')).toEqual({
        pinned: 'updated_at_desc',
        normal: 'updated_at_desc',
      })

      localStorage.setItem('fragmenta_sort_prefs_local_default_v1', 'null')
      expect(loadSortPrefs('local_default')).toEqual({
        pinned: 'updated_at_desc',
        normal: 'updated_at_desc',
      })

      localStorage.setItem(
        'fragmenta_sort_prefs_local_default_v1',
        JSON.stringify({ pinned: 'custom', normal: 'unknown_sort' }),
      )
      expect(loadSortPrefs('local_default')).toEqual({
        pinned: 'custom',
        normal: 'updated_at_desc',
      })
    })

    it('ワークスペース切替時にスコープごとの設定を独立して保持する', () => {
      const scopeA = resolveSortScopeKey('local', {
        id: 'ws-a',
        syncFilePath: 'data/a.json',
      })
      const scopeB = resolveSortScopeKey('local', {
        id: 'ws-b',
        syncFilePath: 'data/b.json',
      })

      saveSortPrefs(scopeA, { pinned: 'custom', normal: 'created_at_asc' })
      expect(loadSortPrefs(scopeA)).toEqual({
        pinned: 'custom',
        normal: 'created_at_asc',
      })
      // 別ワークスペースへ切り替えた際は未保存ならデフォルト値になる
      expect(loadSortPrefs(scopeB)).toEqual({
        pinned: 'updated_at_desc',
        normal: 'updated_at_desc',
      })

      saveSortPrefs(scopeB, { pinned: 'updated_at_asc', normal: 'custom' })
      expect(loadSortPrefs(scopeA)).toEqual({
        pinned: 'custom',
        normal: 'created_at_asc',
      })
      expect(loadSortPrefs(scopeB)).toEqual({
        pinned: 'updated_at_asc',
        normal: 'custom',
      })
    })

    it('localStorage が例外を投げる環境でも安全にフォールバックする', () => {
      vi.stubGlobal('localStorage', {
        getItem() {
          throw new Error('storage disabled')
        },
        setItem() {
          throw new Error('storage disabled')
        },
      })

      expect(loadSortPrefs('local_default')).toEqual({
        pinned: 'updated_at_desc',
        normal: 'updated_at_desc',
      })
      expect(() =>
        saveSortPrefs('local_default', {
          pinned: 'custom',
          normal: 'custom',
        }),
      ).not.toThrow()
    })
  })

  describe('bundleChains persistence', () => {
    it('未保存・不正値時は true へフォールバックし、false 保存時は false を返す', () => {
      expect(loadBundleChainsPref()).toBe(true)

      localStorage.setItem('fragmenta_bundle_chains_v1', 'invalid')
      expect(loadBundleChainsPref()).toBe(true)

      saveBundleChainsPref(false)
      expect(loadBundleChainsPref()).toBe(false)

      saveBundleChainsPref(true)
      expect(loadBundleChainsPref()).toBe(true)
    })
  })

  describe('layoutMode persistence', () => {
    it('未保存・不正値時は masonry へフォールバックし、single 保存時は single を返す', () => {
      expect(loadLayoutModePref()).toBe('masonry')

      localStorage.setItem('fragmenta_layout_v1', 'unknown')
      expect(loadLayoutModePref()).toBe('masonry')

      saveLayoutModePref('single')
      expect(loadLayoutModePref()).toBe('single')

      saveLayoutModePref('masonry')
      expect(loadLayoutModePref()).toBe('masonry')
    })
  })

  describe('removeSortPrefs', () => {
    it('指定スコープのソート設定を localStorage から削除する', () => {
      saveSortPrefs('local_ws_del', {
        pinned: 'custom',
        normal: 'created_at_asc',
      })
      expect(
        localStorage.getItem('fragmenta_sort_prefs_local_ws_del_v1'),
      ).not.toBeNull()

      removeSortPrefs('local_ws_del')
      expect(
        localStorage.getItem('fragmenta_sort_prefs_local_ws_del_v1'),
      ).toBeNull()
    })
  })

  describe('autoSync persistence', () => {
    it('未保存時はデフォルト ON（true）となり、OFF/ON を永続化できる', () => {
      expect(loadAutoSyncPref()).toBe(true)

      saveAutoSyncPref(false)
      expect(loadAutoSyncPref()).toBe(false)

      saveAutoSyncPref(true)
      expect(loadAutoSyncPref()).toBe(true)
    })
  })
})
