import { For } from 'solid-js'

const SKELETON_CARDS = [
  { id: 1, lines: ['w-3/4', 'w-full', 'w-5/6'] },
  { id: 2, lines: ['w-2/3', 'w-full', 'w-4/5', 'w-1/2'] },
  { id: 3, lines: ['w-1/2', 'w-5/6'] },
  { id: 4, lines: ['w-4/5', 'w-full', 'w-2/3'] },
  { id: 5, lines: ['w-3/5', 'w-full', 'w-4/5'] },
  { id: 6, lines: ['w-2/3', 'w-11/12', 'w-1/3'] },
]

/**
 * 付箋一覧読み込み中に表示するスピナー＋スケルトンカード UI
 */
export function NotesLoadingSkeleton() {
  return (
    <div
      class="space-y-6 px-3 pt-3 pb-24 md:px-4 md:pt-5 md:pb-24"
      role="status"
      aria-label="付箋を読み込み中"
    >
      <div class="flex items-center justify-center gap-2.5 text-sm text-th-text-muted">
        <span
          class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-th-border border-t-th-accent"
          aria-hidden="true"
        />
        <span>付箋を読み込み中...</span>
      </div>
      <div class="@container" aria-hidden="true">
        <div class="grid grid-cols-1 gap-3 @[580px]:grid-cols-2 @[920px]:grid-cols-3 @[1280px]:grid-cols-4 md:gap-4">
          <For each={SKELETON_CARDS}>
            {(card) => (
              <div class="animate-pulse rounded-xl border border-th-border bg-th-surface p-4 shadow-xs">
                <div class="mb-3 h-3 w-1/3 rounded bg-th-surface-hover" />
                <div class="space-y-2">
                  <For each={card.lines}>
                    {(widthClass) => (
                      <div
                        class={`h-3 rounded bg-th-surface-hover ${widthClass}`}
                      />
                    )}
                  </For>
                </div>
                <div class="mt-4 flex gap-1.5">
                  <div class="h-5 w-12 rounded-full bg-th-surface-hover" />
                  <div class="h-5 w-14 rounded-full bg-th-surface-hover" />
                </div>
              </div>
            )}
          </For>
        </div>
      </div>
    </div>
  )
}

/**
 * 遅延ロード中のモーダル待ちに表示する軽量フォールバック
 */
export function ModalLoadingFallback() {
  return (
    <div
      class="fixed inset-0 z-50 flex touch-none items-center justify-center overscroll-contain bg-black/50 backdrop-blur-[1px]"
      role="status"
      aria-label="読み込み中"
    >
      <div class="flex items-center gap-2.5 rounded-xl border border-th-border bg-th-surface px-4 py-3 text-sm text-th-text-muted shadow-lg">
        <span
          class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-th-border border-t-th-accent"
          aria-hidden="true"
        />
        <span>読み込み中...</span>
      </div>
    </div>
  )
}

/**
 * パーマリンク解決中の初回データロード完了まで背景非透過で待機する全画面ロード表示
 */
export function PermalinkLoadingOverlay() {
  return (
    <div
      class="fixed inset-0 z-50 flex touch-none items-center justify-center bg-th-bg"
      role="status"
      aria-label="共有付箋を読み込み中"
    >
      <div class="flex items-center gap-2.5 text-sm text-th-text-muted">
        <span
          class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-th-border border-t-th-accent"
          aria-hidden="true"
        />
        <span>読み込み中...</span>
      </div>
    </div>
  )
}
