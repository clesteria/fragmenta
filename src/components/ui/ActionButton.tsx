import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ActionButtonVariant =
  'primary' | 'secondary' | 'danger' | 'danger-soft' | 'warning'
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

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ActionButtonVariant
  size?: ActionButtonSize
  children: ReactNode
}

/**
 * モーダルやバナー内で共通利用するセマンティックカラーの操作ボタン。
 */
export function ActionButton({
  variant = 'secondary',
  size = 'sm',
  type = 'button',
  className = '',
  children,
  ...rest
}: ActionButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  )
}
