import { Show } from 'solid-js'
import { Check, Pin, RefreshCw, Trash2, X } from 'lucide-solid'
import { IconButton } from '../ui/IconButton'

interface NoteDetailHeaderProps {
  isCreateMode: boolean
  isPinned: boolean
  isSaving: boolean
  canSubmit: boolean
  onTogglePin: () => void
  onDelete: () => void
  onSubmit: () => void
  onClose: () => void
}

/**
 * 付箋詳細モーダルの上部ヘッダー（ピン留め・削除/保存/閉じる操作）。
 */
export function NoteDetailHeader(props: NoteDetailHeaderProps) {
  return (
    <div class="flex items-center justify-between gap-2 border-b border-black/10 px-4 py-3 sm:px-5 dark:border-white/10">
      <div class="flex items-center gap-2">
        <button
          type="button"
          onClick={() => props.onTogglePin()}
          title={props.isPinned ? 'ピン留め解除' : 'ピン留め'}
          class={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
            props.isPinned
              ? 'bg-th-warning-soft text-th-warning-text'
              : 'text-th-text-muted hover:bg-th-hover-tint'
          }`}
        >
          <Pin
            class={`h-3.5 w-3.5 ${props.isPinned ? 'fill-th-warning' : ''}`}
            aria-hidden="true"
          />
          <span>{props.isPinned ? 'ピン留め中' : 'ピン留め'}</span>
        </button>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <Show when={props.isSaving}>
          <span class="inline-flex items-center gap-1 text-xs text-th-text-muted">
            <RefreshCw class="h-3 w-3 animate-spin" aria-hidden="true" />
            同期中...
          </span>
        </Show>
        <Show when={!props.isCreateMode}>
          <IconButton
            variant="danger"
            disabled={props.isSaving}
            onClick={() => props.onDelete()}
            label="付箋を削除"
            icon={<Trash2 class="h-4.5 w-4.5" aria-hidden="true" />}
          />
        </Show>
        <IconButton
          variant="primary"
          disabled={!props.canSubmit}
          active={props.canSubmit}
          onClick={() => props.onSubmit()}
          label={props.isCreateMode ? '付箋を作成' : '変更を保存'}
          icon={<Check class="h-4.5 w-4.5" aria-hidden="true" />}
        />
        <IconButton
          disabled={props.isSaving}
          onClick={() => props.onClose()}
          title="破棄して閉じる"
          label="閉じる"
          icon={<X class="h-4.5 w-4.5" aria-hidden="true" />}
        />
      </div>
    </div>
  )
}
