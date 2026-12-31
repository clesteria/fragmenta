export type TauriInvoker = <T = unknown>(
  cmd: string,
  args?: Record<string, unknown>,
) => Promise<T>

export interface TauriEventEnvelope<T = unknown> {
  event: string
  id: number
  payload: T
}

/**
 * Tauri 2 ランタイムが WebView に注入する最小内部 IPC インターフェース。
 * `@tauri-apps/api` を静的依存に含めないことで、Web 版初期バンドルへの混入を防ぐ。
 */
export interface TauriInternals {
  invoke: TauriInvoker
  transformCallback?: <T = unknown>(
    callback?: (response: T) => void,
    once?: boolean,
  ) => number
  unregisterCallback?: (id: number) => void
}

interface TauriWindow extends Window {
  __TAURI_INTERNALS__?: TauriInternals
}

/**
 * Tauri イベントを購読し、同期の解除関数を返す。
 * 非 Tauri 環境や必要な内部 API が揃っていない場合は例外を投げず no-op の解除関数を返す。
 * 非同期登録の完了前に解除関数が呼ばれた場合も、登録完了後に自動で unlisten / コールバック解放を行う。
 */
export function listenTauriEvent<T = unknown>(
  event: string,
  handler: (payload: T) => void,
): () => void {
  if (typeof window === 'undefined') {
    return () => undefined
  }
  const internals = (window as TauriWindow).__TAURI_INTERNALS__
  if (
    typeof internals?.invoke !== 'function' ||
    typeof internals?.transformCallback !== 'function'
  ) {
    return () => undefined
  }

  let disposed = false
  let eventId: number | null = null

  const callbackId = internals.transformCallback<TauriEventEnvelope<T>>(
    (message) => {
      if (disposed) return
      handler(message.payload)
    },
  )

  const cleanupCallback = () => {
    internals.unregisterCallback?.(callbackId)
  }

  const unlistenById = (id: number) => {
    void Promise.resolve(
      internals.invoke('plugin:event|unlisten', { event, eventId: id }),
    ).catch(() => undefined)
  }

  void Promise.resolve(
    internals.invoke<number>('plugin:event|listen', {
      event,
      target: { kind: 'Any' },
      handler: callbackId,
    }),
  )
    .then((id) => {
      if (disposed) {
        unlistenById(id)
        cleanupCallback()
        return
      }
      eventId = id
    })
    .catch(() => {
      // unhandled rejection を防ぎ、登録済みコールバックのみ解放する
      cleanupCallback()
    })

  return () => {
    if (disposed) return
    disposed = true
    if (eventId !== null) {
      const id = eventId
      eventId = null
      unlistenById(id)
      cleanupCallback()
    }
  }
}

/**
 * Tauri コマンドを実行する。非 Tauri 環境で呼ばれた場合は例外を投げる。
 */
export async function invokeTauri<T = unknown>(
  cmd: string,
  args?: Record<string, unknown>,
): Promise<T> {
  if (typeof window === 'undefined') {
    throw new Error(`Tauri command "${cmd}" is unavailable outside a window`)
  }
  const invoke = (window as TauriWindow).__TAURI_INTERNALS__?.invoke
  if (typeof invoke !== 'function') {
    throw new Error(`Tauri command "${cmd}" is unavailable in this runtime`)
  }
  return invoke<T>(cmd, args)
}

/**
 * バイナリ配列をスタックオーバーフローなしで Base64 文字列へ変換する。
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

/**
 * Base64 文字列を Uint8Array へ復元する。
 */
export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}
