import type { JSX } from '@solidjs/web'
import { Show } from 'solid-js'
import { X } from '@lucide/solid'
import { IconButton } from './IconButton'

export interface ModalHeaderProps {
  title: string
  subtitle?: JSX.Element | string
  icon?: JSX.Element
  actions?: JSX.Element
  onClose: () => void
  closeLabel?: string
  closeTitle?: string
  closeDisabled?: boolean
  class?: string
}

/**
 * モーダルダイアログ共通のヘッダー（タイトル・アイコン・副題・補助操作・閉じるボタン）。
 */
export function ModalHeader(props: ModalHeaderProps) {
  return (
    <div
      class={`flex shrink-0 items-center justify-between gap-2 border-b border-th-border px-5 py-3.5 ${props.class ?? ''}`.trim()}
    >
      <div class="flex min-w-0 items-center gap-2">
        <Show when={props.icon}>{props.icon}</Show>
        <div class="min-w-0">
          <h2 class="truncate text-sm font-bold text-th-text">{props.title}</h2>
          <Show when={props.subtitle}>
            <p class="mt-0.5 text-2xs text-th-text-muted">{props.subtitle}</p>
          </Show>
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-1.5">
        {props.actions}
        <IconButton
          disabled={props.closeDisabled}
          onClick={() => props.onClose()}
          title={props.closeTitle}
          label={props.closeLabel ?? 'Close'}
          icon={<X class="h-4.5 w-4.5" aria-hidden="true" />}
        />
      </div>
    </div>
  )
}
