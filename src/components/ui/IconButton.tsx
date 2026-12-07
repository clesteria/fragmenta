import type { JSX } from 'solid-js'

export type IconButtonVariant = 'default' | 'danger' | 'primary'

export interface IconButtonProps {
  icon: JSX.Element
  label: string
  title?: string
  onClick: (e: MouseEvent) => void
  disabled?: boolean
  variant?: IconButtonVariant
  active?: boolean
  className?: string
}

/**
 * モーダルヘッダーやバー等で共通利用するアイコンボタン。
 */
export function IconButton(props: IconButtonProps) {
  const disabled = () => props.disabled ?? false
  const variant = () => props.variant ?? 'default'
  const isPrimaryActive = () => props.active ?? !disabled()

  const variantClass = () =>
    variant() === 'danger'
      ? 'text-th-text-muted hover:bg-th-danger-soft hover:text-th-danger disabled:opacity-45'
      : variant() === 'primary'
        ? isPrimaryActive()
          ? 'bg-th-accent text-th-on-accent shadow-xs hover:bg-th-accent-hover'
          : 'cursor-not-allowed text-th-text-subtle ring-1 ring-inset ring-th-accent/35'
        : 'text-th-text-muted hover:bg-th-surface-hover hover:text-th-text disabled:opacity-45'

  return (
    <button
      type="button"
      disabled={disabled()}
      onClick={(e) => props.onClick(e)}
      title={props.title ?? props.label}
      aria-label={props.label}
      class={`rounded-lg p-1.5 transition-[background-color,color,transform] duration-150 enabled:active:scale-95 ${variantClass()} ${props.className ?? ''}`.trim()}
    >
      {props.icon}
    </button>
  )
}
