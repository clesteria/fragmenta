# GitHub・その他クラウドストレージ・ローカルファイル対応

## 概要
現在の GitLab Repository Files API に加え、他の外部ストレージやローカルファイル直接読み書きを選択肢として追加する（Phase 3 のプロバイダ抽象化準備を前提とする）。

## 検討メモ・課題
- **GitHub 対応**:
  - モーダル／バッチ同期により REST API レート制限観点では実用上の問題が生じにくい。
  - GitHub の OAuth トークン交換エンドポイントが CORS 非対応かつ `client_secret` 必須であるため、SPA 完結にする場合は Personal Access Token（PAT）の手動設定方式を採るか、トークン交換のみを仲介する最小限の認証プロキシを組み合わせるかの方針選定が必要。
- **その他クラウドストレージ**:
  - `RemoteStorageProvider` インターフェースを活かし、Google Drive、Dropbox、OneDrive、WebDAV、S3 互換ストレージ（Presigned URL / CORS 設定済み環境）等へのアダプタ追加（SPA 完結型 OAuth / PKCE・CORS 対応可否の精査を含む）。
- **ローカルの File System Access API 対応**:
  - ブラウザの File System Access API を用いてローカル PC 上の JSON ファイルへ直接読み書きできる保存先モード（Chromium 系以外のブラウザやモバイル環境でのフォールバック設計が課題）。
