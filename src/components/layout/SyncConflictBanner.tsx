import { ConflictBanner } from '../ui/ConflictBanner'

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
    <ConflictBanner
      title="他の端末やブラウザでデータが更新されています"
      description="最新のデータを読み込んで未同期の変更を破棄するか、ローカルの変更で上書きするかを選択してください。"
      acceptLabel="最新を読み込む（ローカル変更を破棄）"
      overwriteLabel="ローカルの変更で上書きする"
      disabled={isSyncing}
      onAcceptRemote={onAcceptRemote}
      onForceOverwrite={onForceOverwrite}
      className="mx-6 mt-4 rounded-xl px-4 py-3"
    />
  )
}
