export interface DisclaimerSection {
  id: string
  title: string
  paragraphs: readonly string[]
}

/**
 * 免責モーダルで表示するアプリ全般の免責事項セクション一覧
 */
export const DISCLAIMER_SECTIONS: readonly DisclaimerSection[] = [
  {
    id: 'data-and-as-is',
    title: '無保証（AS IS）',
    paragraphs: [
      '本アプリは同梱の LICENSE に基づき現状有姿（AS IS）で提供され、特定目的への適合性を含め、明示・黙示を問わず一切の保証を行わない。',
    ],
  },
  {
    id: 'usage-responsibility',
    title: 'データの保全と利用者の責任',
    paragraphs: [
      '保存データのバックアップ、利用環境の管理、および外部ストレージ連携を使用する場合のサービス選定・利用規約遵守・認証情報や公開設定の管理は、利用者および運用者自身の責任で行うこと。',
      'データの消失・破損、設定誤りに伴う情報漏えい、連携先サービスの障害・仕様変更・終了等に起因する損害について、開発者は責任を負わない。',
    ],
  },
] as const

/**
 * 保存先・外部連携モーダル（ローカル選択時）で表示する箇条書き注意書き
 */
export const STORAGE_LOCAL_NOTICES: readonly string[] = [
  '付箋・ワークスペースデータはブラウザ内の localStorage および IndexedDB に保存される。',
  'ブラウザデータの消去、端末変更、不具合等に起因するデータの消失・破損について責任を負わないため、重要なデータはエクスポート機能により定期的にバックアップすること。',
] as const

/**
 * 保存先・外部連携モーダル（外部ストレージ選択時）で表示する箇条書き注意書き
 */
export const STORAGE_REMOTE_NOTICES: readonly string[] = [
  '連携先の外部ストレージ（GitLab / S3 互換ストレージ等）の稼働状況、通信障害、仕様変更、利用制限またはサービス終了について、本アプリは保証しない。',
  'OAuth アプリケーション設定、アクセストークン、S3 認証キーおよび公開範囲設定の管理・保護は、利用者自身の責任で行うこと。',
  '同期競合、通信障害、または不具合等に起因するデータの消失・破損に備え、重要なデータはエクスポート機能により定期的にバックアップすること。',
] as const
