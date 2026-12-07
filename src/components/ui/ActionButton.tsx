import { splitProps, type JSX } from 'solid-js'

export type ActionButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'danger-soft'
  | 'warning'
export type ActionButtonSize = 'xs' | 'sm'

const VARIANT_CLASSES: Record<ActionButtonVariant, string> = {
  primary:
    'bg-th-accent font-semibold text-th-on-accent hover:bg-th-accent-hover',
  secondary:
    'border border-th-border font-medium text-th-text hover:bg-th-hover-tint',
  danger: 'bg-th-danger font-semibold text-th-on-accent hover:opacity-90',
  'danger-soft':
    'border border-th-danger-border bg-th-danger-soft font-medium text-th-danger-text hover:opacity-90',
  warning: 'bg-th-warning font-semibold text-th-on-warning hover:opacity-90',
}

const SIZE_CLASSES: Record<ActionButtonSize, string> = {
  xs: 'rounded-md px-2.5 py-1 text-2xs',
  sm: 'rounded-lg px-3 py-1.5 text-xs',
}

interface ActionButtonProps
  extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ActionButtonVariant
  size?: ActionButtonSize
  className?: string
  children: JSX.Element
}

/**
 * モーダルやバナー内で共通利用するセマンティックカラーの操作ボタン。
 */
export function ActionButton(props: ActionButtonProps) {
  const [local, rest] = splitProps(props, [
    'variant',
    'size',
    'type',
    'class',
    'className',
    'children',
  ])
  const variant = () => local.variant ?? 'secondary'
  const size = () => local.size ?? 'sm'

  return (
    <button
      type={local.type ?? 'button'}
      class={`inline-flex items-center justify-center gap-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${SIZE_CLASSES[size()]} ${VARIANT_CLASSES[variant()]} ${local.className ?? local.class ?? ''}`.trim()}
      {...rest}
    >
      {local.children}
    </button>
  )
}
