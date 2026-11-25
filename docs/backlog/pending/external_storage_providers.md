# その他クラウドストレージ・外部プロバイダ対応（保留・記録）

## ステータス
- **S3 互換ストレージ / WebDAV**: Phase 7（`docs/tasks/phase7/01_s3_compatible_provider.md`, `02_webdav_provider.md`）にて実装完了のため本項目から除外。
- 以下は当面の優先実装対象外（保留・棄却の記録）として `pending` に保管する。

## 保留・棄却項目
- **その他コンシューマ向けクラウドストレージ（保留）**:
  - `RemoteStorageProvider` インターフェースを活かし、Google Drive、Dropbox、OneDrive 等へのアダプタ追加（SPA 完結型 OAuth / PKCE・CORS 対応可否の精査を含む）。GitLab / S3 互換 / WebDAV で主要用途をカバーできているため、要望が出るまで保留。
- **GitHub 対応（中止寄りの保留）**:
  - GitLab 対応で Git ホスティングの用途を満たしており、S3 互換プロバイダを必要とする層とも重複が大きい。また OAuth トークン交換エンドポイントが CORS 非対応かつ `client_secret` 必須で SPA 完結性に欠ける（PAT 手動設定または認証プロキシが必要）ため、中止寄りの保留とする。
- **ローカルの File System Access API 対応（棄却）**:
  - ブラウザの File System Access API は iOS WebKit 非対応でありモバイル連携と噛み合わないこと、またローカルファイル直接操作は Web アプリよりも単独デスクトップアプリ化する方が汎用性が高いため棄却。
