import { ConflictBanner } from '../ui/ConflictBanner'

export interface SyncConflictBannerProps {
  isSyncing: boolean
  onAcceptRemote: () => void
  onForceOverwrite: () => void
}

/**
 * BYOS 同期時にリモートとのコンフリクトが検知された際に表示する警告バナー。
 */
export function SyncConflictBanner(props: SyncConflictBannerProps) {
  return (
    <ConflictBanner
      title="Data has been updated on another device or browser"
      description="Load the latest remote data (discarding unsynced changes) or overwrite it with your local changes."
      acceptLabel="Load latest (discard local)"
      overwriteLabel="Overwrite with local"
      disabled={props.isSyncing}
      onAcceptRemote={props.onAcceptRemote}
      onForceOverwrite={props.onForceOverwrite}
      class="mx-6 mt-4 rounded-xl px-4 py-3"
    />
  )
}
