import { onSettled, type Accessor } from 'solid-js'
import { resolveLocalizedErrorMessage, type Locale } from '../domain'
import { pickAndReadImportFile } from '../storage/fileImport'
import { listenTauriEvent } from '../storage/runtime'
import type { PushPersistentNotificationOptions } from '../stores/notificationsStore'
import { defaultModalStack, type ModalStack } from './modalStack'

export const TAURI_MENU_ACTION_EVENT = 'fragmenta://menu-action'
const EXPORT_ERROR_NOTIFICATION_KEY = 'export-error'

export type TauriMenuAction =
  | 'about'
  | 'manage-workspaces'
  | 'import'
  | 'export'
  | 'export-all-workspaces'
  | 'font-settings'

export interface UseTauriMenuActionsOptions {
  locale: Accessor<Locale>
  isStartupLoading: Accessor<boolean>
  isStartupTimedOut: Accessor<boolean>
  isOverlayOpen: Accessor<boolean>
  canManageWorkspaces: Accessor<boolean>
  isReadOnly: Accessor<boolean>
  notesCount: Accessor<number>
  isExporting: Accessor<boolean>
  isImporting: Accessor<boolean>
  onOpenAbout: () => void
  onOpenWorkspaceModal: () => void
  onOpenFontSettings?: () => void
  onImportFile: (file: File) => Promise<void>
  onReportImportError: (err: unknown) => void
  onExportWorkspace: () => Promise<void>
  onExportAllWorkspaces: () => Promise<void>
  pushPersistentNotification: (
    options: PushPersistentNotificationOptions,
  ) => void
  clearNotificationByKey: (key: string) => void
  /** テスト差し替え用のファイル選択・読み込み関数（省略時は `pickAndReadImportFile`） */
  pickImportFile?: () => Promise<File | null>
  /** テスト差し替え用のモーダルスタック（省略時は `defaultModalStack`） */
  modalStack?: ModalStack
}

/**
 * OS メニューバー（`fragmenta://menu-action`）からのアクションを購読し、
 * 安全ガードと排他制御を適用してアプリ内ハンドラへ振り分ける Tauri 専用フック。
 * `src/hooks/index.ts` からは再エクスポートせず、Web ビルドへの混入を防ぐ。
 */
export function useTauriMenuActions(options: UseTauriMenuActionsOptions): void {
  const modalStack = options.modalStack ?? defaultModalStack
  let importPickInFlight = false

  const isSuppressed = (): boolean =>
    options.isStartupLoading() ||
    options.isStartupTimedOut() ||
    options.isOverlayOpen() ||
    modalStack.size() > 0

  const handleAction = (action: unknown): void => {
    if (typeof action !== 'string') return
    if (isSuppressed()) return

    switch (action) {
      case 'about':
        options.onOpenAbout()
        return
      case 'manage-workspaces':
        if (!options.canManageWorkspaces()) return
        options.onOpenWorkspaceModal()
        return
      case 'import':
        if (
          options.isReadOnly() ||
          options.isImporting() ||
          importPickInFlight
        ) {
          return
        }
        importPickInFlight = true
        void (async () => {
          try {
            const file = await (
              options.pickImportFile ?? pickAndReadImportFile
            )()
            if (!file) return
            await options.onImportFile(file)
          } catch (err) {
            options.onReportImportError(err)
          } finally {
            importPickInFlight = false
          }
        })()
        return
      case 'export':
        if (
          options.isReadOnly() ||
          options.notesCount() === 0 ||
          options.isExporting()
        ) {
          return
        }
        void options
          .onExportWorkspace()
          .then(() => {
            options.clearNotificationByKey(EXPORT_ERROR_NOTIFICATION_KEY)
          })
          .catch((err) => {
            options.pushPersistentNotification({
              key: EXPORT_ERROR_NOTIFICATION_KEY,
              message: resolveLocalizedErrorMessage(err, options.locale(), {
                en: 'Failed to export workspace',
                ja: 'Workspace のエクスポートに失敗しました',
              }),
              variant: 'error',
              dismissible: true,
              repeatToastOnUnchanged: true,
            })
          })
        return
      case 'export-all-workspaces':
        if (!options.canManageWorkspaces() || options.isExporting()) return
        void options
          .onExportAllWorkspaces()
          .then(() => {
            options.clearNotificationByKey(EXPORT_ERROR_NOTIFICATION_KEY)
          })
          .catch((err) => {
            options.pushPersistentNotification({
              key: EXPORT_ERROR_NOTIFICATION_KEY,
              message: resolveLocalizedErrorMessage(err, options.locale(), {
                en: 'Failed to export all workspaces',
                ja: '全 Workspace のエクスポートに失敗しました',
              }),
              variant: 'error',
              dismissible: true,
              repeatToastOnUnchanged: true,
            })
          })
        return
      case 'font-settings':
        options.onOpenFontSettings?.()
        return
      default:
        // 未知のアクション ID は no-op
        return
    }
  }

  onSettled(() => {
    const unlisten = listenTauriEvent<string>(
      TAURI_MENU_ACTION_EVENT,
      handleAction,
    )
    return () => {
      unlisten()
    }
  })
}
