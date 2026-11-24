# その他クラウドストレージ・外部プロバイダ対応

## 概要
現在の GitLab Repository Files API に加え、他の外部ストレージを選択肢として追加する検討事項（Phase 3 のプロバイダ抽象化を前提とする）。

## 方針・ステータス整理
- **S3 互換ストレージ（Phase 7 Task 01 へ昇格）**:
  - `docs/tasks/phase7/01_s3_compatible_provider.md` にてタスク化済み。AWS S3 / Cloudflare R2 / MinIO 等を対象とし、PC・モバイル全環境で動作する優先プロバイダとして実装予定。
- **WebDAV（Phase 7 Task 02 へ昇格）**:
  - `docs/tasks/phase7/02_webdav_provider.md` にてタスク化済み。レンタルサーバではなく、セルフホスト・自宅サーバ（Nextcloud / NAS 等）でデータを自分の手元に置いておきたい用途向けとして実装予定。
- **その他コンシューマ向けクラウドストレージ（継続検討）**:
  - `RemoteStorageProvider` インターフェースを活かし、Google Drive、Dropbox、OneDrive 等へのアダプタ追加（SPA 完結型 OAuth / PKCE・CORS 対応可否の精査を含む）。
- **GitHub 対応（中止寄りの保留）**:
  - GitLab 対応で Git ホスティングの用途を満たしており、S3 互換プロバイダを必要とする層とも重複が大きい。また OAuth トークン交換エンドポイントが CORS 非対応かつ `client_secret` 必須で SPA 完結性に欠ける（PAT 手動設定または認証プロキシが必要）ため、優先度を下げて中止寄りの保留とする。
- **ローカルの File System Access API 対応（棄却）**:
  - ブラウザの File System Access API は iOS WebKit 非対応でありモバイル連携と噛み合わないこと、またローカルファイル直接操作は Web アプリよりも単独デスクトップアプリ化する方が汎用性が高いため棄却とする。
