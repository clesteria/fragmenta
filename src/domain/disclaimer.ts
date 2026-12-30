import type { LocalizedText } from './i18n'

export interface DisclaimerSection {
  id: string
  title: LocalizedText
  paragraphs: readonly LocalizedText[]
}

/**
 * 免責モーダルで表示するアプリ全般の免責事項セクション一覧
 */
export const DISCLAIMER_SECTIONS: readonly DisclaimerSection[] = [
  {
    id: 'data-and-as-is',
    title: {
      en: 'No warranty (AS IS)',
      ja: '無保証（AS IS）',
    },
    paragraphs: [
      {
        en: 'This application is provided "AS IS" under the bundled LICENSE, without warranty of any kind, express or implied, including fitness for a particular purpose.',
        ja: '本アプリは同梱の LICENSE に基づき現状有姿（AS IS）で提供され、特定目的への適合性を含め、明示・黙示を問わず一切の保証を行わない。',
      },
    ],
  },
  {
    id: 'usage-responsibility',
    title: {
      en: 'Data preservation and user responsibility',
      ja: 'データの保全と利用者の責任',
    },
    paragraphs: [
      {
        en: 'You are solely responsible for backing up stored data, managing your environment, and—when using external storage—selecting services, complying with their terms of service, and managing credentials and public access settings.',
        ja: '保存データのバックアップ、利用環境の管理、および外部ストレージ連携を使用する場合のサービス選定・利用規約遵守・認証情報や公開設定の管理は、利用者および運用者自身の責任で行うこと。',
      },
      {
        en: 'The developer assumes no liability for any damages resulting from data loss or corruption, information leaks due to misconfiguration, or outages, specification changes, or termination of connected external services.',
        ja: 'データの消失・破損、設定誤りに伴う情報漏えい、連携先サービスの障害・仕様変更・終了等に起因する損害について、開発者は責任を負わない。',
      },
    ],
  },
  {
    id: 'no-migration-guarantee',
    title: {
      en: 'Schema changes and no migration guarantee',
      ja: 'スキーマ変更とマイグレーション非保証',
    },
    paragraphs: [
      {
        en: 'This application does not guarantee automatic data migration across versions. Breaking schema changes may be introduced to both local data (localStorage / IndexedDB) and remote data (BYOS). Always back up your Workspaces using the Export menu before deploying or upgrading to a newer version.',
        ja: '本アプリはバージョン間の自動データマイグレーションを保証しない。ローカルデータ（localStorage / IndexedDB）およびリモートデータ（BYOS）の双方に破壊的スキーマ変更が入る可能性がある。デプロイや新バージョンへの更新前に、必ずエクスポート機能で Workspace をバックアップすること。',
      },
    ],
  },
] as const

const DESKTOP_MIGRATION_SECTION: DisclaimerSection = {
  id: 'no-migration-guarantee',
  title: {
    en: 'Schema changes and no migration guarantee',
    ja: 'スキーマ変更とマイグレーション非保証',
  },
  paragraphs: [
    {
      en: 'This application does not guarantee automatic data migration across versions. Breaking schema changes may be introduced to both local data (local app data directory) and remote data (BYOS). Always back up your Workspaces using the Export menu before upgrading to a newer version.',
      ja: '本アプリはバージョン間の自動データマイグレーションを保証しない。ローカルデータ（ローカルのアプリデータ領域）およびリモートデータ（BYOS）の双方に破壊的スキーマ変更が入る可能性がある。新バージョンへの更新前に、必ずエクスポート機能で Workspace をバックアップすること。',
    },
  ],
}

/**
 * 実行環境に応じた免責事項セクション一覧を返す。
 */
export function getDisclaimerSections(): readonly DisclaimerSection[] {
  if (import.meta.env.VITE_TAURI !== 'true') {
    return DISCLAIMER_SECTIONS
  }
  return DISCLAIMER_SECTIONS.map((section) =>
    section.id === 'no-migration-guarantee'
      ? DESKTOP_MIGRATION_SECTION
      : section,
  )
}

/**
 * 保存先・外部連携モーダル（ローカル選択時）で表示する箇条書き注意書き
 */
export const STORAGE_LOCAL_NOTICES: readonly LocalizedText[] = [
  {
    en: 'Card and Workspace data are stored in your browser via localStorage and IndexedDB.',
    ja: 'Card・Workspace データはブラウザ内の localStorage および IndexedDB に保存される。',
  },
  {
    en: 'Because the developer is not responsible for data loss or corruption caused by clearing browser data, changing devices, or software issues, back up important data regularly using the export feature.',
    ja: 'ブラウザデータの消去、端末変更、不具合等に起因するデータの消失・破損について責任を負わないため、重要なデータはエクスポート機能により定期的にバックアップすること。',
  },
] as const

const DESKTOP_STORAGE_LOCAL_NOTICES: readonly LocalizedText[] = [
  {
    en: 'Card and Workspace data are stored in the local app data directory on your device.',
    ja: 'Card・Workspace データは端末内のローカルのアプリデータ領域に保存される。',
  },
  {
    en: 'Because the developer is not responsible for data loss or corruption caused by deleting app data, changing devices, or software issues, back up important data regularly using the export feature.',
    ja: 'アプリデータの削除、端末変更、不具合等に起因するデータの消失・破損について責任を負わないため、重要なデータはエクスポート機能により定期的にバックアップすること。',
  },
] as const

/**
 * 実行環境に応じたローカル保存先の注意書き一覧を返す。
 */
export function getStorageLocalNotices(): readonly LocalizedText[] {
  return import.meta.env.VITE_TAURI === 'true'
    ? DESKTOP_STORAGE_LOCAL_NOTICES
    : STORAGE_LOCAL_NOTICES
}

/**
 * 保存先・外部連携モーダル（外部ストレージ選択時）で表示する箇条書き注意書き
 */
export const STORAGE_REMOTE_NOTICES: readonly LocalizedText[] = [
  {
    en: 'This application does not guarantee the availability, network reliability, specification changes, usage limits, or continued operation of external storage services (such as GitLab or S3-compatible storage).',
    ja: '連携先の外部ストレージ（GitLab / S3 互換ストレージ等）の稼働状況、通信障害、仕様変更、利用制限またはサービス終了について、本アプリは保証しない。',
  },
  {
    en: 'You are solely responsible for managing and protecting OAuth application settings, access tokens, S3 credentials, and public access settings.',
    ja: 'OAuth アプリケーション設定、アクセストークン、S3 認証キーおよび公開範囲設定の管理・保護は、利用者自身の責任で行うこと。',
  },
  {
    en: 'To prepare for data loss or corruption caused by sync conflicts, network errors, or software issues, back up important data regularly using the export feature.',
    ja: '同期競合、通信障害、または不具合等に起因するデータの消失・破損に備え、重要なデータはエクスポート機能により定期的にバックアップすること。',
  },
] as const
