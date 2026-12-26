import type { JSX } from '@solidjs/web'

export type IconButtonVariant = 'default' | 'danger' | 'primary'
export type IconButtonSize = 'sm' | 'md'

export interface IconButtonProps {
  icon: JSX.Element
  label: string
  title?: string
  onClick?: (e: MouseEvent) => void
  type?: 'button' | 'submit'
  disabled?: boolean
  variant?: IconButtonVariant
  size?: IconButtonSize
  active?: boolean
  pressed?: boolean
  class?: string
}

/**
 * モーダルヘッダーやバー等で共通利用するアイコンボタン。
 */
export function IconButton(props: IconButtonProps) {
  const disabled = () => props.disabled ?? false
  const variant = () => props.variant ?? 'default'
  const size = () => props.size ?? 'md'
  const isPrimaryActive = () => props.active ?? !disabled()

  const sizeClass = () => (size() === 'sm' ? 'rounded p-1' : 'rounded-lg p-1.5')

  const variantClass = () => {
    if (variant() === 'danger') {
      return 'text-th-danger hover:bg-th-danger-soft hover:text-th-danger-text disabled:opacity-45'
    }
    if (variant() === 'primary') {
      return isPrimaryActive()
        ? 'bg-th-accent text-th-on-accent shadow-xs hover:bg-th-accent-hover disabled:opacity-45'
        : 'cursor-not-allowed text-th-text-subtle ring-1 ring-inset ring-th-accent/35'
    }
    if (props.active) {
      return 'bg-th-accent text-th-on-accent hover:bg-th-accent-hover disabled:opacity-45'
    }
    return 'text-th-text-muted hover:bg-th-hover-tint hover:text-th-text disabled:opacity-45'
  }

  return (
    <button
      type={props.type ?? 'button'}
      disabled={disabled()}
      onClick={(e) => props.onClick?.(e)}
      title={props.title ?? props.label}
      aria-label={props.label}
      aria-pressed={
        props.pressed !== undefined
          ? props.pressed
            ? 'true'
            : 'false'
          : undefined
      }
      class={`${sizeClass()} transition-[background-color,color,transform] duration-150 enabled:active:scale-95 ${variantClass()} ${props.class ?? ''}`.trim()}
    >
      {props.icon}
    </button>
  )
}
