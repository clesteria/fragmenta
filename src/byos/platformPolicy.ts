import { createLocalizedError } from '../domain'
import type { ByosConfig } from './config'

/**
 * S3 互換ストレージ設定フォームのプラットフォーム別表示設定。
 */
export interface S3FieldPresentation {
  showPublicReadUrl: boolean
  accessKeyLabel: string
  accessKeyPlaceholder: string
  secretKeyLabel: string
  unsetAuthStatusLabel: string
}

/**
 * プラットフォーム仕様に応じて S3 互換ストレージ設定を正規化する。
 * Tauri 版では Public Read URL を利用しないため空文字へクリアする。
 */
export function normalizeS3ConfigForPlatform(config: ByosConfig): ByosConfig {
  if (import.meta.env.VITE_TAURI === 'true' && config.provider === 's3') {
    return { ...config, s3PublicUrl: '' }
  }
  return config
}

/**
 * 現在のプラットフォームで S3 の Public Read URL をサポートするかを返す。
 */
export function supportsS3PublicUrl(): boolean {
  return import.meta.env.VITE_TAURI !== 'true'
}

/**
 * S3 認証情報クリア（ログアウト／キー削除）時の設定パッチを生成する。
 * Tauri 版では S3 認証情報なしの remote 状態を維持しないため local モードへ戻す。
 */
export function buildS3LogoutConfigPatch(
  provider: ByosConfig['provider'],
): Partial<ByosConfig> {
  if (import.meta.env.VITE_TAURI === 'true' && provider === 's3') {
    return {
      mode: 'local',
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
    }
  }
  return {
    s3AccessKeyId: '',
    s3SecretAccessKey: '',
  }
}

/**
 * S3 未認証公開データアクセス失敗時のローカライズ済みエラーを生成する。
 * Tauri ビルドでは CORS 表記を含まない文言を返し、禁止トークンの混入を防ぐ。
 */
export function buildS3PublicAccessError(cause: unknown): Error {
  if (import.meta.env.VITE_TAURI === 'true') {
    return createLocalizedError(
      {
        en: 'Failed to access public data (check bucket Public Read settings or endpoint anonymous access support)',
        ja: '公開データへのアクセスに失敗しました（バケットの Public Read 設定、またはエンドポイントが匿名アクセスに対応しているか確認してください）',
      },
      { cause },
    )
  }
  return createLocalizedError(
    {
      en: 'Failed to access public data (check bucket Public Read / CORS settings or endpoint anonymous access support)',
      ja: '公開データへのアクセスに失敗しました（バケットの Public Read / CORS 設定、またはエンドポイントが匿名アクセスに対応しているか確認してください）',
    },
    { cause },
  )
}

/**
 * S3 互換ストレージ設定フォーム（S3StorageFields）のプラットフォーム別表示設定を返す。
 */
export function getS3FieldPresentation(): S3FieldPresentation {
  if (import.meta.env.VITE_TAURI === 'true') {
    return {
      showPublicReadUrl: false,
      accessKeyLabel: 'Access Key ID',
      accessKeyPlaceholder: 'Access Key ID',
      secretKeyLabel: 'Secret Access Key',
      unsetAuthStatusLabel: 'Not set (keys required)',
    }
  }
  return {
    showPublicReadUrl: true,
    accessKeyLabel: 'Access Key ID (edit only)',
    accessKeyPlaceholder: 'Leave empty for public read-only',
    secretKeyLabel: 'Secret Access Key (edit only)',
    unsetAuthStatusLabel: 'Not set (public read-only)',
  }
}

/**
 * 現在のプラットフォームで公開閲覧専用の認証モーダル（PublicAuthModal）をサポートするかを返す。
 */
export function supportsPublicReadOnlyAuthModal(): boolean {
  return import.meta.env.VITE_TAURI !== 'true'
}

/**
 * 現在のプラットフォームで初回マウント時の OAuth リダイレクトコールバック処理を実行するかを返す。
 */
export function shouldHandleRedirectAuthCallback(): boolean {
  return import.meta.env.VITE_TAURI !== 'true'
}
