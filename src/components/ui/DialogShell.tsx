import type { JSX } from '@solidjs/web'

type DialogSize = 'sm' | 'md' | 'lg' | '2xl' | 'wide'
type DialogSurface = 'surface' | 'bg'

const SIZE_CLASSES: Record<DialogSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  '2xl': 'max-w-2xl',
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
  scrollable?: boolean
  padding?: boolean
  class?: string
  children: JSX.Element
}

/**
 * モーダルダイアログ共通の外枠コンテナ（role="dialog" / 背景 / 角丸 / 影を統一）。
 */
export function DialogShell(props: DialogShellProps) {
  const size = () => props.size ?? 'md'
  const surface = () => props.surface ?? 'surface'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={props.ariaLabel}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      class={`w-full ${SIZE_CLASSES[size()]} ${SURFACE_CLASSES[surface()]} rounded-2xl border border-th-border shadow-2xl ${
        props.scrollable
          ? 'flex max-h-[90dvh] flex-col overflow-hidden'
          : 'overflow-hidden'
      } ${props.padding ? 'p-5' : ''} ${props.class ?? ''}`.trim()}
    >
      {props.children}
    </div>
  )
}
