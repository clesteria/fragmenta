# Task 01: S3 互換ストレージプロバイダ対応

## 目的

GitLab に続く外部ストレージ（BYOS）の選択肢として、AWS S3 / Cloudflare R2 / MinIO / Backblaze B2 などの S3 互換オブジェクトストレージを追加し、PC・モバイルの全ブラウザから利用可能にする。

## 要件・仕様

- **プロバイダ抽象化と設定拡張**
  - `RemoteProviderType` に `'s3'` を追加し、`createRemoteStorageProvider` から `S3StorageProvider` を生成できるようにする。
  - `ByosConfig` および `SettingsModal` の「保存先・外部連携」タブを拡張し、Endpoint URL・Region・Bucket 名・キープレフィックス・Access Key ID・Secret Access Key（または公開閲覧用の Public Read 設定）を入力・保持できるようにする。
- **ブラウザ完結の署名・通信**
  - Web Crypto API（`crypto.subtle`）を用いた AWS Signature Version 4（SigV4）署名リクエストを実装する。
  - 未認証時（クレデンシャル未入力）で Public Read が許可されたバケット／プレフィックスの場合は、読み取り専用の公開閲覧モードとして動作させる。
- **排他制御と非原子同期の安全順序**
  - `ETag` および `If-Match`（新規作成時は `If-None-Match: *`）による楽観的ロックを実装し、競合時は `RemoteConflictError` を送出する。
  - S3 には複数ファイルの原子的トランザクションがないため、`commitBatch` 相当の処理は以下の安全な順序で実行する。
    1. 新規・更新画像の `PUT`
    2. ワークスペースデータ JSON / `workspaces.json` の `PUT`（競合チェック付き）
    3. 削除対象画像の `DELETE`

## エッジケース・制約

- ブラウザからの直接通信となるため、バケット側で `GET / PUT / DELETE / HEAD`、必要ヘッダ、および `ETag` の `Access-Control-Expose-Headers` を含む CORS 設定が必須となることを設定 UI・マニュアルで案内すること。
- Secret Access Key をブラウザ側へ保持する前提となるため、特定バケット・特定プレフィックスのみに制限した最小権限の IAM ポリシー／トークン発行を推奨として案内すること。
- `If-None-Match` を用いた軽量ポーリングでも `ETag` 比較が機能すること。

## 完了条件

- S3 互換プロバイダでの付箋・画像・ワークスペースの pull / push / 競合検知 / 公開閲覧が動作し、SigV4 署名や同期順序の単体テストがすべてパスすること。
