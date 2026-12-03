import { AlertTriangle } from 'lucide-react'

export interface SyncConflictBannerProps {
  isSyncing: boolean
  onAcceptRemote: () => void
  onForceOverwrite: () => void
}

/**
 * BYOS 同期時にリモートとのコンフリクトが検知された際に表示する警告バナー。
 */
export function SyncConflictBanner({
  isSyncing,
  onAcceptRemote,
  onForceOverwrite,
}: SyncConflictBannerProps) {
  return (
    <div className="mx-6 mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            他の端末やブラウザでデータが更新されています
          </p>
          <p className="mt-0.5 opacity-90">
            最新のデータを読み込んで未同期の変更を破棄するか、ローカルの変更で上書きするかを選択してください。
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isSyncing}
              onClick={onAcceptRemote}
              className="rounded-md border border-amber-400 bg-[var(--th-surface)] px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-[#e5c07b]/50"
            >
              最新を読み込む（ローカル変更を破棄）
            </button>
            <button
              type="button"
              disabled={isSyncing}
              onClick={onForceOverwrite}
              className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              ローカルの変更で上書きする
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
