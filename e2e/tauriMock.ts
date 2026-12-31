import { expect, type Page } from '@playwright/test'

export const TAURI_BASE_URL = 'http://127.0.0.1:4177'

export type TauriMockHandler = (
  args?: Record<string, unknown>,
) => unknown | Promise<unknown>

export interface TauriMockOptions {
  initialKv?: {
    settings?: string
    state?: string
    credentials?: string
  }
  /**
   * コマンド単位のカスタムモックハンドラ。
   * `http_request` やダイアログ／OAuth 等をテストごとに差し替える用途で使う。
   */
  customHandlers?: Record<string, TauriMockHandler>
}

interface StoredImageEntry {
  dataBase64: string
  mimeType: string
  sizeBytes: number
  lastAccessedAt: number
}

export interface TauriMockController {
  invokedCommands: string[]
  listenedEvents: string[]
  getKv: () => { settings: string; state: string; credentials: string }
  setSettings: (content: string) => void
  getSnapshot: (key: string) => string | null
  clearSnapshots: () => void
  emitEvent: (event: string, payload?: unknown) => Promise<void>
}

interface TauriMockBridgeWindow extends Window {
  __fragmentaTauriMockInvoke?: (
    cmd: string,
    args?: Record<string, unknown>,
  ) => Promise<unknown>
  __fragmentaTauriMockEmitEvent?: (event: string, payload?: unknown) => void
  __TAURI_INTERNALS__?: {
    invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>
    transformCallback?: (
      callback?: (response: unknown) => void,
      once?: boolean,
    ) => number
    unregisterCallback?: (id: number) => void
  }
}

/**
 * Base64 文字列のおおよそのバイトサイズを算出する（image_get_meta 用）。
 */
function estimateBase64ByteLength(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding)
}

/**
 * Playwright ページに Tauri 2 内部 IPC（`window.__TAURI_INTERNALS__.invoke`）の
 * メモリ上モックを注入する。リロード後も状態が保持されるよう Node 側で保持する。
 */
export async function installTauriMock(
  page: Page,
  options: TauriMockOptions = {},
): Promise<TauriMockController> {
  const kv = {
    settings: options.initialKv?.settings ?? '{}',
    state: options.initialKv?.state ?? '{}',
    credentials: options.initialKv?.credentials ?? '{}',
  }
  const snapshots = new Map<string, string>()
  const images = new Map<string, StoredImageEntry>()
  const invokedCommands: string[] = []
  const listenedEvents: string[] = []
  const customHandlers = options.customHandlers ?? {}

  const dispatch = async (
    cmd: string,
    args?: Record<string, unknown>,
  ): Promise<unknown> => {
    invokedCommands.push(cmd)

    if (Object.prototype.hasOwnProperty.call(customHandlers, cmd)) {
      return customHandlers[cmd](args)
    }

    switch (cmd) {
      case 'kv_load_all':
        return {
          settings: kv.settings,
          state: kv.state,
          credentials: kv.credentials,
        }
      case 'kv_read_settings':
        return kv.settings
      case 'kv_save_settings':
        kv.settings = String(args?.content ?? '{}')
        return undefined
      case 'kv_save_state':
        kv.state = String(args?.content ?? '{}')
        return undefined
      case 'kv_save_credentials':
        kv.credentials = String(args?.content ?? '{}')
        return undefined
      case 'snapshot_load': {
        const key = String(args?.key ?? '')
        return snapshots.get(key) ?? null
      }
      case 'snapshot_save': {
        const key = String(args?.key ?? '')
        snapshots.set(key, String(args?.content ?? ''))
        return undefined
      }
      case 'snapshot_clear': {
        const key = String(args?.key ?? '')
        snapshots.delete(key)
        return undefined
      }
      case 'image_get': {
        const imageId = String(args?.imageId ?? '')
        const entry = images.get(imageId)
        if (!entry) return null
        entry.lastAccessedAt = Date.now()
        return { dataBase64: entry.dataBase64, mimeType: entry.mimeType }
      }
      case 'image_save': {
        const imageId = String(args?.imageId ?? '')
        const dataBase64 = String(args?.dataBase64 ?? '')
        const mimeType = String(args?.mimeType ?? 'image/webp')
        images.set(imageId, {
          dataBase64,
          mimeType,
          sizeBytes: estimateBase64ByteLength(dataBase64),
          lastAccessedAt: Date.now(),
        })
        return undefined
      }
      case 'image_delete': {
        const imageId = String(args?.imageId ?? '')
        images.delete(imageId)
        return undefined
      }
      case 'image_list_ids':
        return Array.from(images.keys())
      case 'image_get_meta':
        return Array.from(images.entries()).map(([id, entry]) => ({
          id,
          mimeType: entry.mimeType,
          sizeBytes: entry.sizeBytes,
          lastAccessedAt: entry.lastAccessedAt,
        }))
      case 'plugin:event|listen':
        if (typeof args?.event === 'string') {
          listenedEvents.push(args.event)
        }
        return undefined
      case 'plugin:event|unlisten':
      case 'window_set_zoom':
        return undefined
      case 'fonts_list_families':
        return ['Arial', 'Inter', 'JetBrains Mono']
      default:
        throw new Error(`Unmocked Tauri command: ${cmd}`)
    }
  }

  await page.exposeFunction('__fragmentaTauriMockInvoke', dispatch)
  await page.addInitScript(() => {
    const win = window as TauriMockBridgeWindow
    let nextCallbackId = 1
    let nextEventId = 1
    const callbacks = new Map<number, (response: unknown) => void>()
    const listeners = new Map<number, { event: string; callbackId: number }>()

    win.__fragmentaTauriMockEmitEvent = (event: string, payload?: unknown) => {
      for (const [id, entry] of listeners.entries()) {
        if (entry.event !== event) continue
        callbacks.get(entry.callbackId)?.({ event, id, payload })
      }
    }

    win.__TAURI_INTERNALS__ = {
      invoke: (cmd: string, args?: Record<string, unknown>) => {
        if (cmd === 'plugin:event|listen') {
          const event = String(args?.event ?? '')
          const callbackId = Number(args?.handler ?? 0)
          const id = nextEventId++
          listeners.set(id, { event, callbackId })
          if (typeof win.__fragmentaTauriMockInvoke === 'function') {
            void win
              .__fragmentaTauriMockInvoke(cmd, args)
              .catch(() => undefined)
          }
          return Promise.resolve(id)
        }
        if (cmd === 'plugin:event|unlisten') {
          const eventId = Number(args?.eventId ?? 0)
          listeners.delete(eventId)
          if (typeof win.__fragmentaTauriMockInvoke === 'function') {
            void win
              .__fragmentaTauriMockInvoke(cmd, args)
              .catch(() => undefined)
          }
          return Promise.resolve(undefined)
        }
        if (typeof win.__fragmentaTauriMockInvoke !== 'function') {
          return Promise.reject(new Error('Tauri mock bridge is not ready'))
        }
        return win.__fragmentaTauriMockInvoke(cmd, args)
      },
      transformCallback: (callback?: (response: unknown) => void) => {
        const id = nextCallbackId++
        if (callback) {
          callbacks.set(id, callback)
        }
        return id
      },
      unregisterCallback: (id: number) => {
        callbacks.delete(id)
      },
    }
  })

  return {
    invokedCommands,
    listenedEvents,
    getKv: () => ({
      settings: kv.settings,
      state: kv.state,
      credentials: kv.credentials,
    }),
    setSettings: (content: string) => {
      kv.settings = content
    },
    getSnapshot: (key: string) => snapshots.get(key) ?? null,
    clearSnapshots: () => snapshots.clear(),
    emitEvent: async (event: string, payload?: unknown) => {
      await page.evaluate(
        ([eventName, eventPayload]) => {
          const bridge = window as TauriMockBridgeWindow
          bridge.__fragmentaTauriMockEmitEvent?.(eventName, eventPayload)
        },
        [event, payload] as const,
      )
    },
  }
}

/**
 * `VITE_TAURI=true` ビルドのアプリを開き、初期サンプルデータの描画完了まで待機する。
 */
export async function gotoTauriApp(page: Page): Promise<void> {
  await page.goto(TAURI_BASE_URL)
  await expect(
    page.getByRole('article').filter({ hasText: 'fragmenta の基本概念' }),
  ).toBeVisible()
}
