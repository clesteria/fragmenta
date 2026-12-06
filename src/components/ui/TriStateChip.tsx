import type { ReactNode } from 'react'

export type TriStateChipMode = 'include' | 'exclude' | 'none'

const CHIP_STATE_CLASSES: Record<TriStateChipMode, string> = {
  include: 'border-th-accent/30 bg-th-accent-soft text-th-accent-text',
  exclude:
    'border-th-danger-border bg-th-danger-soft text-th-danger-text line-through',
  none: 'border-th-border bg-th-surface text-th-text-muted hover:text-th-text',
}

interface TriStateChipProps {
  mode: TriStateChipMode
  disabled?: boolean
  /** 循環参照などで選択不可であることを示す見た目にするか */
  mutedDisabled?: boolean
  title?: string
  ariaLabel?: string
  onClick: () => void
  className?: string
  children: ReactNode
}

/**
 * 含む / 除外 / 未指定 の 3 状態を切り替えるフィルタ選択チップ。
 */
export function TriStateChip({
  mode,
  disabled = false,
  mutedDisabled = false,
  title,
  ariaLabel,
  onClick,
  className = '',
  children,
}: TriStateChipProps) {
  const stateClass = mutedDisabled
    ? 'cursor-not-allowed border-th-border bg-th-surface text-th-text-subtle opacity-45'
    : CHIP_STATE_CLASSES[mode]

  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors ${stateClass} ${className}`.trim()}
    >
      {children}
    </button>
  )
}
