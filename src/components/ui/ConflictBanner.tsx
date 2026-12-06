import { AlertTriangle } from 'lucide-react'
import { ActionButton } from './ActionButton'

interface ConflictBannerProps {
  title: string
  description: string
  acceptLabel: string
  overwriteLabel: string
  disabled?: boolean
  className?: string
  onAcceptRemote: () => void
  onForceOverwrite: () => void
}

/**
 * 外部ストレージ同期・編集・ワークスペース操作の競合を通知する共通警告バナー。
 */
export function ConflictBanner({
  title,
  description,
  acceptLabel,
  overwriteLabel,
  disabled = false,
  className = '',
  onAcceptRemote,
  onForceOverwrite,
}: ConflictBannerProps) {
  return (
    <div
      className={`border-th-warning-border bg-th-warning-soft text-th-warning-text text-xs ${className}`.trim()}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>
          <p className="mt-0.5 opacity-90">{description}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <ActionButton
              variant="secondary"
              size="xs"
              disabled={disabled}
              onClick={onAcceptRemote}
              className="border-th-warning-border bg-th-surface text-th-warning-text hover:bg-th-warning-soft"
            >
              {acceptLabel}
            </ActionButton>
            <ActionButton
              variant="warning"
              size="xs"
              disabled={disabled}
              onClick={onForceOverwrite}
            >
              {overwriteLabel}
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  )
}
