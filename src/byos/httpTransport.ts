/**
 * BYOS 層（S3 / GitLab / OAuth）が利用するデフォルト HTTP トランスポートの差し替え窓口。
 * 純粋 TypeScript 層として維持し、Tauri 実行時のみアプリ起動時に独自アダプタへ差し替える。
 */
let currentFetchFn: typeof fetch = (...args) => globalThis.fetch(...args)

/**
 * 現在登録されている BYOS 用 HTTP トランスポートを取得する。
 * `window.fetch` の Illegal invocation を防ぐため、常にラッパー関数経由で呼び出す。
 */
export function getByosFetch(): typeof fetch {
  return (...args) => currentFetchFn(...args)
}

/**
 * BYOS 用 HTTP トランスポートを差し替える（起動時に 1 回呼び出す想定）。
 */
export function setByosFetch(fetchFn: typeof fetch): void {
  currentFetchFn = fetchFn
}

/**
 * BYOS 用 HTTP トランスポートを既定の `globalThis.fetch` へ戻す（主にテスト用）。
 */
export function resetByosFetch(): void {
  currentFetchFn = (...args) => globalThis.fetch(...args)
}
