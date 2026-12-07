import type { JSX } from 'solid-js'

export type StatusBannerVariant = 'warning' | 'danger'

const BANNER_VARIANT_CLASSES: Record<StatusBannerVariant, string> = {
  warning: 'border-th-warning-border bg-th-warning-soft text-th-warning-text',
  danger: 'border-th-danger-border bg-th-danger-soft text-th-danger-text',
}

interface StatusBannerProps {
  variant?: StatusBannerVariant
  role?: 'status' | 'alert'
  className?: string
  children: JSX.Element
}

/**
 * 警告・エラー通知をセマンティックカラーで統一表示するバナーコンテナ。
 */
export function StatusBanner(props: StatusBannerProps) {
  const variant = () => props.variant ?? 'warning'

  return (
    <div
      role={props.role}
      aria-live={props.role === 'status' ? 'polite' : undefined}
      class={`rounded-lg border px-3 py-2 text-xs ${BANNER_VARIANT_CLASSES[variant()]} ${props.className ?? ''}`.trim()}
    >
      {props.children}
    </div>
  )
}
