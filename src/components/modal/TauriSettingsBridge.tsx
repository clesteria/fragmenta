import { Show } from 'solid-js'
import type { Locale } from '../../domain/i18n'
import type { PersistentNotificationVariant } from '../../hooks/notificationUtils'
import { useTauriSettingsSync } from '../../hooks/useTauriSettingsSync'
import { SettingsConflictDialog } from './SettingsConflictDialog'

export interface TauriSettingsBridgeProps {
  locale: Locale
  activeWorkspaceId: string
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
}

/**
 * Tauri デスクトップ版専用の settings.json 同期・競合確認ダイアログブリッジ。
 * App.tsx 側の `import.meta.env.VITE_TAURI === 'true'` 分岐配下でのみマウントされ、
 * Web ビルドでは dead-code elimination により除去される。
 */
export function TauriSettingsBridge(props: TauriSettingsBridgeProps) {
  const { pendingSettingsConflict, handleChooseSettingsConflict } =
    useTauriSettingsSync({
      locale: () => props.locale,
      activeWorkspaceId: () => props.activeWorkspaceId,
      pushPersistentNotification: (options) =>
        props.pushPersistentNotification(options),
      clearNotificationByKey: (key) => props.clearNotificationByKey(key),
      syncThemeFromStorage: () => props.syncThemeFromStorage(),
      syncLocaleFromStorage: () => props.syncLocaleFromStorage(),
      reloadWorkspaces: () => props.reloadWorkspaces(),
      reloadViewPrefsFromStorage: () => props.reloadViewPrefsFromStorage(),
    })

  return (
    <Show when={pendingSettingsConflict()}>
      {(pending) => (
        <SettingsConflictDialog
          locale={props.locale}
          conflict={pending().conflict}
          onChoose={handleChooseSettingsConflict}
        />
      )}
    </Show>
  )
}
