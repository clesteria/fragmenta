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
    id: 'external-storage',
    title: '外部ストレージの稼働・規約に関する免責',
    paragraphs: [
      '連携先の外部ストレージ（GitLab / S3 互換ストレージ等）の稼働状況、通信障害、仕様変更、利用制限またはサービス終了について、本アプリは保証しない。',
      '各外部サービスの利用規約・API レート制限・料金体系への適合確認は、利用者自身の責任で行うこと。',
    ],
  },
  {
    id: 'credentials-and-visibility',
    title: '認証情報と公開範囲の管理責任',
    paragraphs: [
      'OAuth アプリケーション設定、アクセストークン、S3 認証キーなどの管理・保護は、利用者およびセルフホスト運用者の責任で行うこと。',
      '連携先リポジトリやバケットの公開範囲設定、ならびに公開用 URL（VITE_S3_PUBLIC_URL 等）の設定誤りに起因する情報漏えいや不正アクセスについて、開発者は責任を負わない。',
    ],
  },
  {
    id: 'data-and-as-is',
    title: '無保証（AS IS）',
    paragraphs: [
      '本アプリは同梱の LICENSE に基づき現状有姿（AS IS）で提供され、特定目的への適合性を含め、明示・黙示を問わず一切の保証を行わない。',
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
