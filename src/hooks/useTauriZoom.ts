import { onSettled } from 'solid-js'
import {
  ZOOM_DEFAULT,
  parseStoredZoomFactor,
  resolveZoomShortcutAction,
  stepZoomFactor,
  type ZoomAction,
} from '../domain/zoom'
import { kvStore, type KvStorageLike } from '../storage/kvStore'
import { invokeTauri, listenTauriEvent } from '../storage/runtime'

const TAURI_MENU_ACTION_EVENT = 'fragmenta://menu-action'
export const TAURI_ZOOM_STORAGE_KEY = 'fragmenta_tauri_zoom_v1'

export interface UseTauriZoomOptions {
  /** テスト差し替え用の KV ストレージ（省略時は `kvStore`） */
  storage?: Pick<KvStorageLike, 'getItem' | 'setItem'>
  /** テスト差し替え用のズーム適用関数（省略時は `window_set_zoom` IPC） */
  setZoom?: (scaleFactor: number) => Promise<void>
  /** テスト差し替え用のキーイベントターゲット（省略時は `window`） */
  eventTarget?: Pick<Window, 'addEventListener' | 'removeEventListener'>
  /** テスト差し替え用のメニューイベント購読関数（省略時は `listenTauriEvent`） */
  listenMenuAction?: (handler: (action: string) => void) => () => void
}

function defaultSetZoom(scaleFactor: number): Promise<void> {
  return invokeTauri<void>('window_set_zoom', { scaleFactor })
}

function isZoomAction(value: unknown): value is ZoomAction {
  return value === 'zoom-in' || value === 'zoom-out' || value === 'zoom-reset'
}

/**
 * Tauri デスクトップ版のズーム倍率（50%〜200%、10% 刻み）を
 * 起動時復元・OS メニュー操作・WebView 補完ショートカットで管理する Tauri 専用フック。
 * `src/hooks/index.ts` からは再エクスポートせず、Web ビルドへの混入を防ぐ。
 */
export function useTauriZoom(options: UseTauriZoomOptions = {}): void {
  const storage = options.storage ?? kvStore
  const setZoom = options.setZoom ?? defaultSetZoom
  const listenMenuAction =
    options.listenMenuAction ??
    ((handler: (action: string) => void) =>
      listenTauriEvent<string>(TAURI_MENU_ACTION_EVENT, handler))

  let currentZoom = ZOOM_DEFAULT

  const applyZoomIpc = (scaleFactor: number): void => {
    void Promise.resolve(setZoom(scaleFactor)).catch(() => {
      // IPC 失敗時は未処理 Promise rejection にせず安全に継続する
    })
  }

  const handleAction = (action: ZoomAction): void => {
    const next =
      action === 'zoom-in'
        ? stepZoomFactor(currentZoom, 'in')
        : action === 'zoom-out'
          ? stepZoomFactor(currentZoom, 'out')
          : ZOOM_DEFAULT
    if (next === currentZoom) return
    currentZoom = next
    storage.setItem(TAURI_ZOOM_STORAGE_KEY, String(next))
    applyZoomIpc(next)
  }

  const handleKeyDown = (event: Event): void => {
    const keyEvent = event as KeyboardEvent
    const action = resolveZoomShortcutAction(keyEvent)
    if (!action) return
    keyEvent.preventDefault()
    handleAction(action)
  }

  onSettled(() => {
    currentZoom = parseStoredZoomFactor(storage.getItem(TAURI_ZOOM_STORAGE_KEY))
    applyZoomIpc(currentZoom)

    const target =
      options.eventTarget ?? (typeof window !== 'undefined' ? window : null)
    target?.addEventListener('keydown', handleKeyDown)

    const unlisten = listenMenuAction((action) => {
      if (!isZoomAction(action)) return
      handleAction(action)
    })

    return () => {
      target?.removeEventListener('keydown', handleKeyDown)
      unlisten()
    }
  })
}
