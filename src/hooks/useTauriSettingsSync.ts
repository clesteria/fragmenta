import { createSignal, onSettled, type Accessor } from 'solid-js'
import { getLocalizedText, type Locale } from '../domain/i18n'
import {
  onExternalSettingsApplied,
  onSettingsCorruption,
  reloadSettingsFromDisk,
  setSettingsConflictResolver,
} from '../storage/kvStore'
import type {
  ExternalSettingsAppliedEvent,
  SettingsConflictChoice,
  SettingsWorkspaceConflict,
} from '../storage/settingsMerge'
import type { PersistentNotificationVariant } from './notificationUtils'

export interface PendingSettingsConflict {
  conflict: SettingsWorkspaceConflict
  resolve: (choice: SettingsConflictChoice) => void
}

export interface SettingsSyncAdapter {
  onSettingsCorruption: (listener: (corrupted: boolean) => void) => () => void
  onExternalSettingsApplied: (
    listener: (event: ExternalSettingsAppliedEvent) => void,
  ) => () => void
  reloadSettingsFromDisk: () => Promise<void>
  setSettingsConflictResolver: (
    resolver:
      | ((
          conflict: SettingsWorkspaceConflict,
        ) => Promise<SettingsConflictChoice>)
      | null,
  ) => void
}

const DEFAULT_SETTINGS_SYNC_ADAPTER: SettingsSyncAdapter = {
  onSettingsCorruption,
  onExternalSettingsApplied,
  reloadSettingsFromDisk,
  setSettingsConflictResolver,
}

export interface UseTauriSettingsSyncOptions {
  locale: Accessor<Locale>
  activeWorkspaceId: Accessor<string>
  pushPersistentNotification: (options: {
    key: string
    variant: PersistentNotificationVariant
    message: string
  }) => void
  clearNotificationByKey: (key: string) => void
  syncThemeFromStorage: () => void
  syncLocaleFromStorage: () => void
  reloadWorkspaces: () => void | Promise<void>
  reloadViewPrefsFromStorage: () => void
  /** 単体テスト用のアダプタ差し替え口 */
  adapter?: SettingsSyncAdapter
}

/**
 * Tauri デスクトップ版における settings.json の破損通知・外部変更再読込・
 * 競合確認ダイアログ待機状態を一元管理するフック。
 *
 * Web ビルドのバレル経路とプラットフォーム境界を分離するため、
 * `src/hooks/index.ts` からは再エクスポートせず `TauriSettingsBridge.tsx` から直接参照する。
 */
export function useTauriSettingsSync(options: UseTauriSettingsSyncOptions) {
  const adapter = options.adapter ?? DEFAULT_SETTINGS_SYNC_ADAPTER
  const [pendingSettingsConflict, setPendingSettingsConflict] =
    createSignal<PendingSettingsConflict | null>(null)

  const handleChooseSettingsConflict = (choice: SettingsConflictChoice) => {
    const current = pendingSettingsConflict()
    if (!current) return
    setPendingSettingsConflict(null)
    current.resolve(choice)
  }

  onSettled(() => {
    const disposeCorruption = adapter.onSettingsCorruption((corrupted) => {
      if (corrupted) {
        options.pushPersistentNotification({
          key: 'settings-json-corrupted',
          variant: 'error',
          message: getLocalizedText(options.locale(), {
            en: 'settings.json contains a syntax error. Automatic overwriting is paused until it is fixed.',
            ja: 'settings.json に構文エラーがあるため、修正されるまで自動上書きを停止しています。',
          }),
        })
      } else {
        options.clearNotificationByKey('settings-json-corrupted')
      }
    })

    const disposeExternal = adapter.onExternalSettingsApplied((event) => {
      if ('theme' in event) {
        options.syncThemeFromStorage()
      }
      if ('locale' in event) {
        options.syncLocaleFromStorage()
      }
      if (event.workspacesChanged) {
        void options.reloadWorkspaces()
      }
      if (
        event.changedPrefsWorkspaceIds.includes(options.activeWorkspaceId())
      ) {
        options.reloadViewPrefsFromStorage()
      }
    })

    const handleWindowFocus = () => {
      void adapter.reloadSettingsFromDisk()
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void adapter.reloadSettingsFromDisk()
      }
    }

    window.addEventListener('focus', handleWindowFocus)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    adapter.setSettingsConflictResolver(
      (conflict) =>
        new Promise<SettingsConflictChoice>((resolve) => {
          setPendingSettingsConflict({ conflict, resolve })
        }),
    )

    return () => {
      disposeCorruption()
      disposeExternal()
      window.removeEventListener('focus', handleWindowFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      adapter.setSettingsConflictResolver(null)
    }
  })

  return {
    pendingSettingsConflict,
    handleChooseSettingsConflict,
  }
}
