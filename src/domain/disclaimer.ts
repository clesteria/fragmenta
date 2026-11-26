export interface DisclaimerSection {
  id: string
  title: string
  paragraphs: readonly string[]
}

/**
 * 設定モーダル「免責」タブ等で表示する免責事項セクション一覧
 */
export const DISCLAIMER_SECTIONS: readonly DisclaimerSection[] = [
  {
    id: 'external-storage',
    title: '外部ストレージの稼働・規約に関する免責',
    paragraphs: [
      '連携先の外部ストレージ（GitLab / S3 互換ストレージ / WebDAV 等）の稼働状況、通信障害、仕様変更、利用制限またはサービス終了について、本アプリは保証しない。',
      '各外部サービスの利用規約・API レート制限・料金体系への適合確認は、利用者自身の責任で行うこと。',
    ],
  },
  {
    id: 'credentials-and-visibility',
    title: '認証情報と公開範囲の管理責任',
    paragraphs: [
      'OAuth アプリケーション設定、アクセストークン、S3 認証キー、WebDAV 認証情報などの管理・保護は、利用者およびセルフホスト運用者の責任で行うこと。',
      '連携先リポジトリやバケットの公開範囲設定、ならびに公開用 URL（VITE_S3_PUBLIC_URL 等）の設定誤りに起因する情報漏えいや不正アクセスについて、開発者は責任を負わない。',
    ],
  },
  {
    id: 'data-and-as-is',
    title: 'データの保全と無保証（AS IS）',
    paragraphs: [
      '本アプリは同梱の LICENSE に基づき現状有姿（AS IS）で提供され、特定目的への適合性を含め、明示・黙示を問わず一切の保証を行わない。',
      'ブラウザデータの消去、同期競合、通信障害、または不具合等に起因するデータの消失・破損について責任を負わないため、重要なデータは設定画面のエクスポート機能等により定期的にバックアップすること。',
    ],
  },
] as const
