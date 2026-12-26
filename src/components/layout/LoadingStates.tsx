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
          <div class="flex flex-col items-center gap-2 text-th-dock-text md:gap-3">
            <img
              src={`${import.meta.env.BASE_URL}loading.webp`}
              alt=""
              width="32"
              height="32"
              class="pixelated h-16 w-16 shrink-0 md:h-24 md:w-24 xl:h-32 xl:w-32"
            />
            <svg
              viewBox="0 0 64 9"
              fill="currentColor"
              shape-rendering="crispEdges"
              class="loading-pixel-text block shrink-0"
              aria-hidden="true"
            >
              <path d="M0 0h1v1h-1zM4 0h1v1h-1zM19 0h1v1h-1zM41 0h1v1h-1zM44 0h1v1h-1zM0 1h2v1h-2zM4 1h1v1h-1zM19 1h1v1h-1zM41 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM4 2h1v1h-1zM7 2h3v1h-3zM12 2h1v1h-1zM16 2h1v1h-1zM19 2h1v1h-1zM26 2h3v1h-3zM32 2h3v1h-3zM38 2h4v1h-4zM43 2h2v1h-2zM47 2h4v1h-4zM54 2h4v1h-4zM0 3h1v1h-1zM3 3h2v1h-2zM6 3h1v1h-1zM10 3h1v1h-1zM12 3h1v1h-1zM16 3h1v1h-1zM19 3h1v1h-1zM25 3h1v1h-1zM29 3h1v1h-1zM35 3h1v1h-1zM37 3h1v1h-1zM41 3h1v1h-1zM44 3h1v1h-1zM47 3h1v1h-1zM51 3h1v1h-1zM53 3h1v1h-1zM57 3h1v1h-1zM0 4h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM10 4h1v1h-1zM12 4h1v1h-1zM14 4h1v1h-1zM16 4h1v1h-1zM19 4h1v1h-1zM25 4h1v1h-1zM29 4h1v1h-1zM32 4h4v1h-4zM37 4h1v1h-1zM41 4h1v1h-1zM44 4h1v1h-1zM47 4h1v1h-1zM51 4h1v1h-1zM53 4h1v1h-1zM57 4h1v1h-1zM0 5h1v1h-1zM4 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM12 5h1v1h-1zM14 5h1v1h-1zM16 5h1v1h-1zM19 5h1v1h-1zM25 5h1v1h-1zM29 5h1v1h-1zM31 5h1v1h-1zM35 5h1v1h-1zM37 5h1v1h-1zM41 5h1v1h-1zM44 5h1v1h-1zM47 5h1v1h-1zM51 5h1v1h-1zM53 5h1v1h-1zM57 5h1v1h-1zM0 6h1v1h-1zM4 6h1v1h-1zM7 6h3v1h-3zM13 6h1v1h-1zM15 6h1v1h-1zM19 6h5v1h-5zM26 6h3v1h-3zM32 6h4v1h-4zM38 6h4v1h-4zM43 6h3v1h-3zM47 6h1v1h-1zM51 6h1v1h-1zM54 6h4v1h-4zM57 7h1v1h-1zM54 8h3v1h-3z" />
              <rect x="59" y="6" width="1" height="1" />
              <rect class="loading-dot-2" x="61" y="6" width="1" height="1" />
              <rect class="loading-dot-3" x="63" y="6" width="1" height="1" />
            </svg>
          </div>
        </div>
      )}
    </FloatingPresence>
  )
}
