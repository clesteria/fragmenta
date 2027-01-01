import { createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import type { DisplayFontSettings } from '../domain/displayFonts'
import type { Locale } from '../domain/i18n'
import {
  FONT_LIST_LOAD_ERROR_NOTIFICATION_KEY,
  useTauriFontSettings,
} from './useTauriFontSettings'

function createTestContext(overrides?: {
  locale?: Locale
  settings?: DisplayFontSettings
  listFamilies?: () => Promise<string[]>
}) {
  let dispose!: () => void
  const [locale, setLocale] = createSignal<Locale>(overrides?.locale ?? 'en')
  const [isFontSettingsOpen, setIsFontSettingsOpen] = createSignal(false)
  const pushPersistentNotification = vi.fn()
  const clearNotificationByKey = vi.fn()
  const loadSettings = vi.fn<() => DisplayFontSettings>(() => ({
    ui: null,
    body: null,
    mono: null,
    ...overrides?.settings,
  }))
  const saveSettings = vi.fn<(s: DisplayFontSettings) => DisplayFontSettings>(
    (s) => s,
  )
  const applySettings = vi.fn<(s: DisplayFontSettings) => void>()
  const listFamilies =
    overrides?.listFamilies ?? vi.fn(async () => ['Inter', 'JetBrains Mono'])

  const api = createRoot((rootDispose) => {
    dispose = rootDispose
    return useTauriFontSettings({
      locale,
      isFontSettingsOpen,
      setIsFontSettingsOpen,
      pushPersistentNotification,
      clearNotificationByKey,
      listFamilies,
      loadSettings,
      saveSettings,
      applySettings,
    })
  })

  return {
    api,
    dispose,
    setLocale,
    isFontSettingsOpen,
    setIsFontSettingsOpen,
    pushPersistentNotification,
    clearNotificationByKey,
    loadSettings,
    saveSettings,
    applySettings,
    listFamilies,
  }
}

describe('useTauriFontSettings', () => {
  it('取得成功時はエラー通知をクリアし、取得済み一覧でモーダルを開く', async () => {
    const ctx = createTestContext({
      listFamilies: vi.fn(async () => ['Arial', 'Inter']),
    })
    try {
      await ctx.api.openFontSettings()
      flush()

      expect(ctx.clearNotificationByKey).toHaveBeenCalledWith(
        FONT_LIST_LOAD_ERROR_NOTIFICATION_KEY,
      )
      expect(ctx.api.fontFamilies()).toEqual(['Arial', 'Inter'])
      expect(ctx.isFontSettingsOpen()).toBe(true)
      expect(ctx.api.isFontLoadErrorDialogOpen()).toBe(false)
      expect(ctx.pushPersistentNotification).not.toHaveBeenCalled()

      ctx.api.closeFontSettings()
      flush()
      expect(ctx.isFontSettingsOpen()).toBe(false)
      expect(ctx.api.fontFamilies()).toBeNull()
    } finally {
      ctx.dispose()
    }
  })

  it('取得失敗かつカスタム設定あり時は 2 択ダイアログのみ開き、常駐通知を発火しない', async () => {
    const ctx = createTestContext({
      settings: { ui: 'Inter', body: null, mono: null },
      listFamilies: vi.fn(async () => {
        throw new Error('fontdb scan failed')
      }),
    })
    try {
      await ctx.api.openFontSettings()
      flush()

      expect(ctx.isFontSettingsOpen()).toBe(false)
      expect(ctx.api.fontFamilies()).toBeNull()
      expect(ctx.api.isFontLoadErrorDialogOpen()).toBe(true)
      expect(ctx.pushPersistentNotification).not.toHaveBeenCalled()
    } finally {
      ctx.dispose()
    }
  })

  it('2 択ダイアログで Cancel すると設定を変更せず閉じる', async () => {
    const ctx = createTestContext({
      settings: { ui: null, body: 'BIZ UDPGothic', mono: null },
      listFamilies: vi.fn(async () => {
        throw new Error('fontdb scan failed')
      }),
    })
    try {
      await ctx.api.openFontSettings()
      flush()
      expect(ctx.api.isFontLoadErrorDialogOpen()).toBe(true)

      ctx.api.cancelFontLoadErrorDialog()
      flush()

      expect(ctx.api.isFontLoadErrorDialogOpen()).toBe(false)
      expect(ctx.saveSettings).not.toHaveBeenCalled()
      expect(ctx.applySettings).not.toHaveBeenCalled()
    } finally {
      ctx.dispose()
    }
  })

  it('2 択ダイアログでリセットすると 3 スロットすべて null で保存・適用して閉じる', async () => {
    const ctx = createTestContext({
      settings: { ui: 'Inter', body: 'BIZ UDPGothic', mono: 'JetBrains Mono' },
      listFamilies: vi.fn(async () => {
        throw new Error('fontdb scan failed')
      }),
    })
    try {
      await ctx.api.openFontSettings()
      flush()
      expect(ctx.api.isFontLoadErrorDialogOpen()).toBe(true)

      ctx.api.resetFontsToSystemDefault()
      flush()

      expect(ctx.saveSettings).toHaveBeenCalledWith({
        ui: null,
        body: null,
        mono: null,
      })
      expect(ctx.applySettings).toHaveBeenCalledWith({
        ui: null,
        body: null,
        mono: null,
      })
      expect(ctx.api.isFontLoadErrorDialogOpen()).toBe(false)
    } finally {
      ctx.dispose()
    }
  })

  it('取得失敗かつ全スロット System default 時はエラー常駐通知のみ発行する（英語 / 日本語）', async () => {
    const ctxEn = createTestContext({
      locale: 'en',
      settings: { ui: null, body: null, mono: null },
      listFamilies: vi.fn(async () => {
        throw new Error('fontdb scan failed')
      }),
    })
    try {
      await ctxEn.api.openFontSettings()
      flush()

      expect(ctxEn.isFontSettingsOpen()).toBe(false)
      expect(ctxEn.api.isFontLoadErrorDialogOpen()).toBe(false)
      expect(ctxEn.pushPersistentNotification).toHaveBeenCalledWith({
        key: 'font-list-load-error',
        message: 'Failed to load system fonts.',
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })
    } finally {
      ctxEn.dispose()
    }

    const ctxJa = createTestContext({
      locale: 'ja',
      settings: { ui: null, body: null, mono: null },
      listFamilies: vi.fn(async () => {
        throw new Error('fontdb scan failed')
      }),
    })
    try {
      await ctxJa.api.openFontSettings()
      flush()

      expect(ctxJa.pushPersistentNotification).toHaveBeenCalledWith({
        key: 'font-list-load-error',
        message: 'システムフォント一覧の取得に失敗しました。',
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })
    } finally {
      ctxJa.dispose()
    }
  })

  it('取得中・モーダル表示中・2 択ダイアログ表示中の二重要求を抑止する', async () => {
    let resolvePending!: (families: string[]) => void
    const listFamilies = vi.fn(
      () =>
        new Promise<string[]>((resolve) => {
          resolvePending = resolve
        }),
    )
    const ctx = createTestContext({
      settings: { ui: 'Inter', body: null, mono: null },
      listFamilies,
    })
    try {
      // 1. 取得中の二重要求を抑止
      const first = ctx.api.openFontSettings()
      const second = ctx.api.openFontSettings()
      expect(listFamilies).toHaveBeenCalledTimes(1)

      resolvePending(['Inter'])
      await Promise.all([first, second])
      flush()
      expect(ctx.isFontSettingsOpen()).toBe(true)

      // 2. モーダル表示中の再要求を抑止
      await ctx.api.openFontSettings()
      expect(listFamilies).toHaveBeenCalledTimes(1)

      // 3. 閉じた後に失敗して 2 択ダイアログが開いている間の再要求を抑止
      ctx.api.closeFontSettings()
      flush()
      listFamilies.mockRejectedValueOnce(new Error('failed'))
      await ctx.api.openFontSettings()
      flush()
      expect(ctx.api.isFontLoadErrorDialogOpen()).toBe(true)
      expect(listFamilies).toHaveBeenCalledTimes(2)

      await ctx.api.openFontSettings()
      expect(listFamilies).toHaveBeenCalledTimes(2)
    } finally {
      ctx.dispose()
    }
  })
})
