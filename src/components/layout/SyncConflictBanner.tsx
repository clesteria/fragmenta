import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { ConflictBanner } from '../ui/ConflictBanner'

export interface SyncConflictBannerProps {
  locale?: Locale
  isSyncing: boolean
  onAcceptRemote: () => void
  onForceOverwrite: () => void
}

/**
 * BYOS 同期時にリモートとのコンフリクトが検知された際に表示する警告バナー。
 */
export function SyncConflictBanner(props: SyncConflictBannerProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  return (
    <ConflictBanner
      title={getLocalizedText(locale(), {
        en: 'Data has been updated on another device or browser',
        ja: '他の端末やブラウザでデータが更新されています',
      })}
      description={getLocalizedText(locale(), {
        en: 'Load the latest remote data (discarding unsynced changes) or overwrite it with your local changes.',
        ja: '最新のデータを読み込んで未同期の変更を破棄するか、ローカルの変更で上書きするかを選択してください。',
      })}
      acceptLabel="Load latest (discard local)"
      overwriteLabel="Overwrite with local"
      disabled={props.isSyncing}
      onAcceptRemote={props.onAcceptRemote}
      onForceOverwrite={props.onForceOverwrite}
      class="mx-6 mt-4 rounded-xl px-4 py-3"
    />
  )
}
