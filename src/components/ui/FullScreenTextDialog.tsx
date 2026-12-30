import type { JSX } from '@solidjs/web'
import { X } from '@lucide/solid'

interface FullScreenTextDialogProps {
  ariaLabel: string
  closeAriaLabel: string
  onClose: () => void
  children: JSX.Element
}

/**
 * 黒透過背景・枠無しの全画面スクロールダイアログ（ライセンス・免責表示用）。
 */
export function FullScreenTextDialog(props: FullScreenTextDialogProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={props.ariaLabel}
      class="fixed inset-0 z-[70] flex flex-col bg-black/85 text-white backdrop-blur-sm"
    >
      <div class="flex items-center justify-end px-5 py-3">
        <button
          type="button"
          aria-label={props.closeAriaLabel}
          onClick={() => props.onClose()}
          class="rounded-full p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X class="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div class="flex-1 overflow-y-auto px-6 pb-10">{props.children}</div>
    </div>
  )
}

interface FullScreenTextPreProps {
  text: string
}

/**
 * FullScreenTextDialog 内で等幅プレーンテキストを表示する共通 <pre> 要素。
 */
export function FullScreenTextPre(props: FullScreenTextPreProps) {
  return (
    <pre class="mx-auto max-w-4xl font-mono text-2xs leading-relaxed whitespace-pre-wrap break-words text-white/90">
      {props.text}
    </pre>
  )
}
