import { Show } from 'solid-js'
import { FloatingPresence } from '../ui/FloatingPresence'
import { createDelayedFallbackVisible } from './loadingStateUtils'

/**
 * 遅延ロード中のモーダル待ちに表示する軽量フォールバック
 * 高速な読込完了時の点滅を防ぐため、一定時間経過後にのみ描画する
 */
export function ModalLoadingFallback() {
  const isVisible = createDelayedFallbackVisible()

  return (
    <Show when={isVisible()}>
      <div
        class="fixed inset-0 z-50 flex touch-none items-center justify-center overscroll-contain bg-black/50 backdrop-blur-[1px]"
        role="status"
        aria-label="Loading"
      >
        <div class="flex items-center gap-2.5 rounded-xl border border-th-border bg-th-surface px-4 py-3 text-sm text-th-text-muted shadow-lg">
          <span
            class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-th-border border-t-th-accent"
            aria-hidden="true"
          />
          <span>Loading...</span>
        </div>
      </div>
    </Show>
  )
}

interface FullscreenLoadingOverlayProps {
  isOpen: boolean
  ariaLabel?: string
}

/**
 * 初期起動・ワークスペース切替・パーマリンク解決などのデータロード完了まで表示する全画面ロード表示（終了時はフェードアウト）
 */
export function FullscreenLoadingOverlay(props: FullscreenLoadingOverlayProps) {
  return (
    <FloatingPresence isOpen={props.isOpen} exitDurationMs={380}>
      {(state) => (
        <div
          class={`fixed inset-0 z-40 flex touch-none items-end justify-end bg-th-loading-bg p-6 sm:p-8 md:p-10 ${
            state.isExiting
              ? 'animate-loading-fade-out pointer-events-none'
              : ''
          }`}
          role="status"
          aria-label={props.ariaLabel ?? 'Loading'}
        >
          <div class="flex items-center gap-3 text-lg font-medium tracking-wide text-th-dock-text sm:text-2xl md:gap-4 md:text-3xl lg:text-4xl xl:text-5xl 2xl:text-6xl">
            <span
              class="inline-block h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-th-dock-border border-t-th-dock-text sm:h-6 sm:w-6 md:h-7 md:w-7 md:border-4 lg:h-9 lg:w-9 xl:h-11 xl:w-11 2xl:h-13 2xl:w-13"
              aria-hidden="true"
            />
            <span>Now Loading...</span>
          </div>
        </div>
      )}
    </FloatingPresence>
  )
}
