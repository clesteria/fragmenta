import { createSignal, type Accessor } from 'solid-js'
import {
  DEFAULT_DISPLAY_FONT_SETTINGS,
  DISPLAY_FONT_SLOTS,
  type DisplayFontSettings,
} from '../domain/displayFonts'
import { getLocalizedText, type Locale } from '../domain/i18n'
import {
  applyDisplayFontSettings,
  listSystemFontFamilies,
  loadDisplayFontSettings,
  saveDisplayFontSettings,
} from '../storage/tauriDisplayFonts'
import type { PushPersistentNotificationOptions } from '../stores/notificationsStore'

export const FONT_LIST_LOAD_ERROR_NOTIFICATION_KEY = 'font-list-load-error'

export interface UseTauriFontSettingsOptions {
  locale: Accessor<Locale>
  isFontSettingsOpen: Accessor<boolean>
  setIsFontSettingsOpen: (open: boolean) => void
  pushPersistentNotification: (
    options: PushPersistentNotificationOptions,
  ) => void
  clearNotificationByKey: (key: string) => void
  /** テスト差し替え用の OS フォント一覧取得関数（省略時は `listSystemFontFamilies`） */
  listFamilies?: () => Promise<string[]>
  /** テスト差し替え用の表示フォント設定読み込み関数（省略時は `loadDisplayFontSettings`） */
  loadSettings?: () => DisplayFontSettings
  /** テスト差し替え用の表示フォント設定保存関数（省略時は `saveDisplayFontSettings`） */
  saveSettings?: (settings: DisplayFontSettings) => DisplayFontSettings
  /** テスト差し替え用の表示フォント設定適用関数（省略時は `applyDisplayFontSettings`） */
  applySettings?: (settings: DisplayFontSettings) => void
}

/**
 * Tauri デスクトップ版専用のフォント設定起動制御フック。
 * `listSystemFontFamilies()` を事前取得し、成功時のみ `FontSettingsModal` をマウントする。
 * 失敗時はカスタムフォント設定の有無に応じて 2 択 `ConfirmDialog` または常駐エラー通知へ振り分ける。
 * `src/hooks/index.ts` からは再エクスポートせず、Web ビルドへの混入を防ぐ。
 */
export function useTauriFontSettings(options: UseTauriFontSettingsOptions) {
  const listFamilies = options.listFamilies ?? listSystemFontFamilies
  const loadSettings = options.loadSettings ?? loadDisplayFontSettings
  const saveSettings = options.saveSettings ?? saveDisplayFontSettings
  const applySettings = options.applySettings ?? applyDisplayFontSettings

  const [fontFamilies, setFontFamilies] = createSignal<
    readonly string[] | null
  >(null)
  const [isFontLoadErrorDialogOpen, setIsFontLoadErrorDialogOpen] =
    createSignal(false)
  let isRequestInFlight = false

  const openFontSettings = async (): Promise<void> => {
    if (
      isRequestInFlight ||
      options.isFontSettingsOpen() ||
      isFontLoadErrorDialogOpen()
    ) {
      return
    }
    isRequestInFlight = true
    try {
      const families = await listFamilies()
      options.clearNotificationByKey(FONT_LIST_LOAD_ERROR_NOTIFICATION_KEY)
      setFontFamilies(families)
      options.setIsFontSettingsOpen(true)
    } catch {
      const current = loadSettings()
      const hasCustomFont = DISPLAY_FONT_SLOTS.some(
        (slot) => current[slot] !== null,
      )
      if (hasCustomFont) {
        setIsFontLoadErrorDialogOpen(true)
      } else {
        options.pushPersistentNotification({
          key: FONT_LIST_LOAD_ERROR_NOTIFICATION_KEY,
          message: getLocalizedText(options.locale(), {
            en: 'Failed to load system fonts.',
            ja: 'システムフォント一覧の取得に失敗しました。',
          }),
          variant: 'error',
          dismissible: true,
          repeatToastOnUnchanged: true,
        })
      }
    } finally {
      isRequestInFlight = false
    }
  }

  const closeFontSettings = (): void => {
    options.setIsFontSettingsOpen(false)
    setFontFamilies(null)
  }

  const cancelFontLoadErrorDialog = (): void => {
    setIsFontLoadErrorDialogOpen(false)
  }

  const resetFontsToSystemDefault = (): void => {
    const normalized = saveSettings({ ...DEFAULT_DISPLAY_FONT_SETTINGS })
    applySettings(normalized)
    setIsFontLoadErrorDialogOpen(false)
  }

  return {
    fontFamilies,
    isFontLoadErrorDialogOpen,
    openFontSettings,
    closeFontSettings,
    cancelFontLoadErrorDialog,
    resetFontsToSystemDefault,
  }
}
