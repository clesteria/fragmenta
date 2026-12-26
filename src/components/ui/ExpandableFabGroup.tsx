import type { JSX } from '@solidjs/web'
import { Show } from 'solid-js'
import { SUB_FAB_CLASS } from './SingleCardActionFabs'

/** 横展開・ポップオーバーを開いている間の親サブ FAB スタイル */
export const ACTIVE_SUB_FAB_CLASS =
  'relative flex h-10 w-10 items-center justify-center rounded-full border border-th-accent bg-th-accent text-th-on-accent shadow-lg transition-transform duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45'

export interface ExpandableFabGroupProps {
  /** サブアクションが展開されているか */
  isOpen: boolean
  /** 親 FAB クリック時のトグルハンドラ */
  onToggle: () => void
  /** 親 FAB を無効化するか */
  disabled?: boolean
  /** 親 FAB のアクセシブルネーム（例: "Tags", "Move"） */
  label: string
  /** 親 FAB のツールチップ（未指定時は label） */
  title?: string
  /** 親 FAB 内に描画するアイコン */
  icon: JSX.Element
  /** 親 FAB の横方向へ展開するサブアクションボタン群 */
  children: JSX.Element
}

/**
 * 親丸アイコン FAB から固定少数のサブアクションボタンを左方向へ横展開する共通 UI パターン。
 */
export function ExpandableFabGroup(props: ExpandableFabGroupProps) {
  return (
    <div class="relative flex items-center">
      <Show when={props.isOpen}>
        <div
          role="group"
          aria-label={`${props.label} actions`}
          class="absolute right-full top-1/2 mr-2 flex -translate-y-1/2 items-center gap-2"
        >
          {props.children}
        </div>
      </Show>

      <button
        type="button"
        disabled={props.disabled}
        onClick={() => props.onToggle()}
        title={props.title ?? props.label}
        aria-label={props.label}
        aria-expanded={props.isOpen ? 'true' : 'false'}
        class={props.isOpen ? ACTIVE_SUB_FAB_CLASS : SUB_FAB_CLASS}
      >
        {props.icon}
      </button>
    </div>
  )
}
