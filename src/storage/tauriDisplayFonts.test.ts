import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { kvStore, resetKvStoreForTest } from './kvStore'
import {
  applyDisplayFontSettings,
  applyStoredDisplayFontSettings,
  DISPLAY_FONTS_STORAGE_KEY,
  listSystemFontFamilies,
  loadDisplayFontSettings,
  saveDisplayFontSettings,
} from './tauriDisplayFonts'

function createMemoryLocalStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key)
    },
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
  }
}

function createStyleTarget() {
  const values = new Map<string, string>()
  const setProperty = vi.fn((key: string, value: string) => {
    values.set(key, value)
  })
  const removeProperty = vi.fn((key: string) => {
    values.delete(key)
    return ''
  })
  const target = {
    style: {
      setProperty,
      removeProperty,
      getPropertyValue: (key: string) => values.get(key) ?? '',
    },
  } as unknown as HTMLElement
  return { target, values, setProperty, removeProperty }
}

describe('tauriDisplayFonts', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryLocalStorage())
    resetKvStoreForTest()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('saveDisplayFontSettings / loadDisplayFontSettings で正規化して永続化できる', () => {
    const saved = saveDisplayFontSettings({
      ui: '  Inter ',
      body: '',
      mono: 'JetBrains Mono',
    })
    expect(saved).toEqual({
      ui: 'Inter',
      body: null,
      mono: 'JetBrains Mono',
    })
    expect(loadDisplayFontSettings()).toEqual(saved)
    expect(kvStore.getItem(DISPLAY_FONTS_STORAGE_KEY)).toBe(
      JSON.stringify(saved),
    )
  })

  it('全区分が未設定なら kvStore キーを削除する', () => {
    saveDisplayFontSettings({ ui: 'Inter', body: null, mono: null })
    expect(kvStore.getItem(DISPLAY_FONTS_STORAGE_KEY)).not.toBeNull()

    saveDisplayFontSettings({ ui: null, body: '   ', mono: null })
    expect(kvStore.getItem(DISPLAY_FONTS_STORAGE_KEY)).toBeNull()
  })

  it('破損 JSON が保存されていても既定値を返す', () => {
    kvStore.setItem(DISPLAY_FONTS_STORAGE_KEY, '{broken')
    expect(loadDisplayFontSettings()).toEqual({
      ui: null,
      body: null,
      mono: null,
    })
  })

  it('applyDisplayFontSettings は設定ありで setProperty、未設定で removeProperty を呼ぶ', () => {
    const { target, values, setProperty, removeProperty } = createStyleTarget()

    applyDisplayFontSettings(
      { ui: 'Inter', body: null, mono: 'JetBrains Mono' },
      target,
    )

    expect(setProperty).toHaveBeenCalledWith(
      '--app-font-ui',
      "'Inter', var(--app-font-ui-default)",
    )
    expect(removeProperty).toHaveBeenCalledWith('--app-font-body')
    expect(setProperty).toHaveBeenCalledWith(
      '--app-font-mono',
      "'JetBrains Mono', var(--app-font-mono-default)",
    )
    expect(values.get('--app-font-ui')).toBe(
      "'Inter', var(--app-font-ui-default)",
    )
    expect(values.has('--app-font-body')).toBe(false)
    expect(values.get('--app-font-mono')).toBe(
      "'JetBrains Mono', var(--app-font-mono-default)",
    )
  })

  it('applyStoredDisplayFontSettings は documentElement へ保存済み設定を反映する', () => {
    const { target, values } = createStyleTarget()
    values.set('--app-font-mono', 'old-mono')
    vi.stubGlobal('document', { documentElement: target })

    saveDisplayFontSettings({
      ui: 'Hiragino Sans',
      body: 'Noto Serif JP',
      mono: null,
    })

    applyStoredDisplayFontSettings()

    expect(values.get('--app-font-ui')).toBe(
      "'Hiragino Sans', var(--app-font-ui-default)",
    )
    expect(values.get('--app-font-body')).toBe(
      "'Noto Serif JP', var(--app-font-ui)",
    )
    expect(values.has('--app-font-mono')).toBe(false)
  })

  it('listSystemFontFamilies は fonts_list_families コマンドを呼び出す', async () => {
    const invokeMock = vi.fn().mockResolvedValue(['Inter', 'Menlo'])
    vi.stubGlobal('window', { __TAURI_INTERNALS__: { invoke: invokeMock } })

    await expect(listSystemFontFamilies()).resolves.toEqual(['Inter', 'Menlo'])
    expect(invokeMock).toHaveBeenCalledWith('fonts_list_families', undefined)
  })
})
