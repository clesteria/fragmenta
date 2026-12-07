import { AlertTriangle } from 'lucide-solid'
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
export function ConflictBanner(props: ConflictBannerProps) {
  return (
    <div
      class={`border-th-warning-border bg-th-warning-soft text-th-warning-text text-xs ${props.className ?? ''}`.trim()}
    >
      <div class="flex items-start gap-2.5">
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <p class="font-semibold">{props.title}</p>
          <p class="mt-0.5 opacity-90">{props.description}</p>
          <div class="mt-2.5 flex flex-wrap gap-2">
            <ActionButton
              variant="secondary"
              size="xs"
              disabled={props.disabled ?? false}
              onClick={() => props.onAcceptRemote()}
              className="border-th-warning-border bg-th-surface text-th-warning-text hover:bg-th-warning-soft"
            >
              {props.acceptLabel}
            </ActionButton>
            <ActionButton
              variant="warning"
              size="xs"
              disabled={props.disabled ?? false}
              onClick={() => props.onForceOverwrite()}
            >
              {props.overwriteLabel}
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  )
}
