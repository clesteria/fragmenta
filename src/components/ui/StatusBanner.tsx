import type { ReactNode } from 'react'

export type StatusBannerVariant = 'warning' | 'danger'

const BANNER_VARIANT_CLASSES: Record<StatusBannerVariant, string> = {
  warning: 'border-th-warning-border bg-th-warning-soft text-th-warning-text',
  danger: 'border-th-danger-border bg-th-danger-soft text-th-danger-text',
}

interface StatusBannerProps {
  variant?: StatusBannerVariant
  role?: 'status' | 'alert'
  className?: string
  children: ReactNode
}

/**
 * 警告・エラー通知をセマンティックカラーで統一表示するバナーコンテナ。
 */
export function StatusBanner({
  variant = 'warning',
  role,
  className = '',
  children,
}: StatusBannerProps) {
  return (
    <div
      role={role}
      aria-live={role === 'status' ? 'polite' : undefined}
      className={`rounded-lg border px-3 py-2 text-xs ${BANNER_VARIANT_CLASSES[variant]} ${className}`.trim()}
    >
      {children}
    </div>
  )
}
