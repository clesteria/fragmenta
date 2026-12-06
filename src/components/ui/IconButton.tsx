import type { MouseEvent, ReactNode } from 'react'

export type IconButtonVariant = 'default' | 'danger' | 'primary'

export interface IconButtonProps {
  icon: ReactNode
  label: string
  /** ホバー時のツールチップ文言。省略時は label を使用する。 */
  title?: string
  onClick: (e: MouseEvent<HTMLButtonElement>) => void
  disabled?: boolean
  variant?: IconButtonVariant
  /** primary バリアント時の活性スタイル制御。省略時は !disabled を用いる。 */
  active?: boolean
  className?: string
}

/**
 * モーダルヘッダーやバー等で共通利用するアイコンボタン。
 * title と aria-label の双方を必ず備え、サイズとダークモード hover を統一する。
 */
export function IconButton({
  icon,
  label,
  title,
  onClick,
  disabled = false,
  variant = 'default',
  active,
  className = '',
}: IconButtonProps) {
  const isPrimaryActive = active ?? !disabled
  const variantClass =
    variant === 'danger'
      ? 'text-th-text-muted hover:bg-th-danger-soft hover:text-th-danger disabled:opacity-45'
      : variant === 'primary'
        ? isPrimaryActive
          ? 'bg-th-accent text-th-on-accent shadow-xs hover:bg-th-accent-hover'
          : 'cursor-not-allowed text-th-text-subtle ring-1 ring-inset ring-th-accent/35'
        : 'text-th-text-muted hover:bg-th-surface-hover hover:text-th-text disabled:opacity-45'

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title ?? label}
      aria-label={label}
      className={`rounded-lg p-1.5 transition-[background-color,color,transform] duration-150 enabled:active:scale-95 ${variantClass} ${className}`.trim()}
    >
      {icon}
    </button>
  )
}
