import type { JSX } from '@solidjs/web'

/**
 * FAB 左下角に表示する可変幅のキーアサインヒントバッジ（非タッチ環境のみ表示）。
 */
export function KeyHintBadge(props: { label: JSX.Element }) {
  return (
    <span
      aria-hidden="true"
      class="pointer-events-none absolute -bottom-1 -left-1 z-10 hidden h-4 min-w-4 items-center justify-center rounded-full border border-th-border-strong bg-th-surface px-1 text-3xs leading-none font-semibold text-th-text-muted shadow-xs [@media(hover:hover)_and_(pointer:fine)]:inline-flex"
    >
      {props.label}
    </span>
  )
}
