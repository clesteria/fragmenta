import { AlertTriangle } from 'lucide-react'
import { getNoteSummary } from '../../domain'
import type { Note } from '../../types'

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
        <div className="border-b border-[var(--th-warning-border)] bg-[var(--th-warning-soft)]/70 px-4 py-2 text-xs text-[var(--th-warning-text)] sm:px-6">
          <span className="font-medium">連結先として作成: </span>
          <span>
            「{getNoteSummary(parentNote.content, 30) || parentNote.id}」
          </span>
        </div>
      )}

      {/* 競合・同期エラー通知バナー */}
      {hasConflict && (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:px-6">
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                他の端末やブラウザでデータが更新されています
              </p>
              <p className="mt-0.5 opacity-90">
                最新のデータを読み込んで編集内容を破棄するか、この編集内容で上書きするかを選択してください。
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={onAcceptRemoteConflict}
                  className="rounded-md border border-amber-400 bg-[var(--th-surface)] px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-[#e5c07b]/50"
                >
                  最新を読み込む（編集を破棄）
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={onForceOverwriteConflict}
                  className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  この内容で上書きする
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {txError && (
        <div className="border-b border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-4 py-2.5 text-xs text-[var(--th-danger-text)] sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <span>{txError}</span>
            <button
              type="button"
              onClick={onDismissTxError}
              className="rounded px-1.5 py-0.5 font-medium hover:bg-black/8 dark:hover:bg-[var(--th-surface)]/10"
            >
              閉じる
            </button>
          </div>
        </div>
      )}
    </>
  )
}
