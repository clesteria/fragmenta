export const DEMO_NOTICE_NOTIFICATION_KEY = 'demo-environment'

export const DEMO_NOTICE_TITLE = 'This is a demo environment'

/**
 * デモ環境注意書きの本文（初回表示時は言語設定変更前の段階のため日英を改行併記する）
 */
export const DEMO_NOTICE_MESSAGE = [
  'This site is continuously updated to the latest version for preview purposes. Breaking changes may affect or clear your local and remote data. Please avoid storing important data here, or keep backups using Export.',
  'このサイトは動作確認用のデモ環境であり、常に最新版へ更新される。破壊的変更によりローカル・リモートデータが破損または消去される場合があるため、重要なデータは保存せず、必要な場合は Export でバックアップすること。',
].join('\n')

export interface DemoNoticeNotificationPayload {
  key: typeof DEMO_NOTICE_NOTIFICATION_KEY
  title: string
  message: string
  variant: 'warning'
  alsoToast: true
  dismissible: true
}

/**
 * デモビルド時にリロードごと登録する常駐通知ペイロードを生成する
 */
export function buildDemoNoticeNotification(): DemoNoticeNotificationPayload {
  return {
    key: DEMO_NOTICE_NOTIFICATION_KEY,
    title: DEMO_NOTICE_TITLE,
    message: DEMO_NOTICE_MESSAGE,
    variant: 'warning',
    alsoToast: true,
    dismissible: true,
  }
}
