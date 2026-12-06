import { getNoteSummary } from '../../domain'
import type { Note } from '../../types'
import { ConflictBanner } from '../ui/ConflictBanner'
import { StatusBanner } from '../ui/StatusBanner'

interface NoteDetailBannersProps {
  isCreateMode: boolean
  parentNote?: Note | null
  hasConflict: boolean
  isSaving: boolean
  txError: string | null
  onAcceptRemoteConflict: () => void
  onForceOverwriteConflict: () => void
  onDismissTxError: () => void
}

/**
 * 付箋詳細モーダルの案内・競合通知・トランザクションエラーバナー群。
 */
export function NoteDetailBanners({
  isCreateMode,
  parentNote,
  hasConflict,
  isSaving,
  txError,
  onAcceptRemoteConflict,
  onForceOverwriteConflict,
  onDismissTxError,
}: NoteDetailBannersProps) {
  return (
    <>
      {/* 連続作成時の親ノート案内 */}
      {isCreateMode && parentNote && (
        <div className="border-b border-th-warning-border bg-th-warning-soft/70 px-4 py-2 text-xs text-th-warning-text sm:px-6">
          <span className="font-medium">連結先として作成: </span>
          <span>
            「{getNoteSummary(parentNote.content, 30) || parentNote.id}」
          </span>
        </div>
      )}

      {/* 競合・同期エラー通知バナー */}
      {hasConflict && (
        <ConflictBanner
          title="他の端末やブラウザでデータが更新されています"
          description="最新のデータを読み込んで編集内容を破棄するか、この編集内容で上書きするかを選択してください。"
          acceptLabel="最新を読み込む（編集を破棄）"
          overwriteLabel="この内容で上書きする"
          disabled={isSaving}
          onAcceptRemote={onAcceptRemoteConflict}
          onForceOverwrite={onForceOverwriteConflict}
          className="border-0 border-b px-4 py-3 sm:px-6"
        />
      )}

      {txError && (
        <StatusBanner
          variant="danger"
          className="rounded-none border-0 border-b px-4 py-2.5 sm:px-6"
        >
          <div className="flex items-center justify-between gap-2">
            <span>{txError}</span>
            <button
              type="button"
              onClick={onDismissTxError}
              className="rounded px-1.5 py-0.5 font-medium hover:bg-th-hover-tint"
            >
              閉じる
            </button>
          </div>
        </StatusBanner>
      )}
    </>
  )
}
