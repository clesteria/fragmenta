import type { ReactNode } from 'react'

type DialogSize = 'sm' | 'md' | 'lg' | 'wide'
type DialogSurface = 'surface' | 'bg'

const SIZE_CLASSES: Record<DialogSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  wide: 'max-w-md md:max-w-3xl',
}

const SURFACE_CLASSES: Record<DialogSurface, string> = {
  surface: 'bg-th-surface',
  bg: 'bg-th-bg',
}

interface DialogShellProps {
  ariaLabel: string
  size?: DialogSize
  surface?: DialogSurface
  /** 長尺コンテンツ向けに max-h-[90dvh] flex-col を適用するか */
  scrollable?: boolean
  padding?: boolean
  className?: string
  children: ReactNode
}

/**
 * モーダルダイアログ共通の外枠コンテナ（role="dialog" / 背景 / 角丸 / 影を統一）。
 */
export function DialogShell({
  ariaLabel,
  size = 'md',
  surface = 'surface',
  scrollable = false,
  padding = false,
  className = '',
  children,
}: DialogShellProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      className={`w-full ${SIZE_CLASSES[size]} ${SURFACE_CLASSES[surface]} rounded-2xl border border-th-border shadow-2xl ${
        scrollable
          ? 'flex max-h-[90dvh] flex-col overflow-hidden'
          : 'overflow-hidden'
      } ${padding ? 'p-5' : ''} ${className}`.trim()}
    >
      {children}
    </div>
  )
}
