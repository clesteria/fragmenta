import { createSignal, onCleanup, type Accessor } from 'solid-js'

/**
 * 遅延ロードモーダルのフォールバック表示を開始するまでの待機時間（ms）
 * 高速なチャンク読込時に暗幕が一瞬挟まって点滅するのを防ぐ
 */
export const MODAL_LOADING_FALLBACK_DELAY_MS = 180

/**
 * 指定時間経過後にのみ true を返す遅延表示用シグナルを生成する
 * アンマウント時は待機タイマーを確実に解放する
 */
export function createDelayedFallbackVisible(
  delayMs = MODAL_LOADING_FALLBACK_DELAY_MS,
): Accessor<boolean> {
  const [isVisible, setIsVisible] = createSignal(false)
  const timerId = globalThis.setTimeout(() => {
    setIsVisible(true)
  }, delayMs)

  onCleanup(() => {
    globalThis.clearTimeout(timerId)
  })

  return isVisible
}

/**
 * 一覧のローディングスケルトンを表示すべきかを判定する
 * キャッシュが0件かつリモート同期・ワークスペース取得中の場合も空状態チラつきを防ぐため表示する
 */
export function shouldShowNotesLoading(
  isLoading: boolean,
  isSyncing: boolean,
  isLoadingWorkspaces: boolean,
  noteCount: number,
): boolean {
  return isLoading || ((isSyncing || isLoadingWorkspaces) && noteCount === 0)
}
