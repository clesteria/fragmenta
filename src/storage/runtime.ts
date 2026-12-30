export type TauriInvoker = <T = unknown>(
  cmd: string,
  args?: Record<string, unknown>,
) => Promise<T>

/**
 * Tauri 2 ランタイムが WebView に注入する最小内部 IPC インターフェース。
 * `@tauri-apps/api` を静的依存に含めないことで、Web 版初期バンドルへの混入を防ぐ。
 */
export interface TauriInternals {
  invoke: TauriInvoker
}

interface TauriWindow extends Window {
  __TAURI_INTERNALS__?: TauriInternals
}

/**
 * 現在の実行環境が Tauri 2 デスクトップ WebView かどうかを判定する。
 */
export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false
  const win = window as TauriWindow
  return typeof win.__TAURI_INTERNALS__?.invoke === 'function'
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
