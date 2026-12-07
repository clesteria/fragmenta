# Task 01: WebDAV ストレージプロバイダ対応の削除

## 目的

外部ストレージ連携（BYOS）から WebDAV プロバイダ対応を削除し、対応範囲を GitLab と S3 互換ストレージ（MinIO 等を含む）へ絞り込むことで、設定 UI・認証分岐・テストの保守コストを削減する。

## 要件・仕様

- **WebDAV 実装・テスト・型定義の削除**
  - [src/byos/webdavStorage.ts](../../../../src/byos/webdavStorage.ts) および [src/byos/webdavStorage.test.ts](../../../../src/byos/webdavStorage.test.ts) を削除する。
  - [src/byos/config.ts](../../../../src/byos/config.ts) から `RemoteProviderType` の `'webdav'`、`WebDavAuthType`、`webdav*` 設定・資格情報フィールド、`hasWebDavCredentials` 等を削除する。
  - [src/byos/authClient.ts](../../../../src/byos/authClient.ts)（`webdavAuthClient`）、[src/byos/providerFactory.ts](../../../../src/byos/providerFactory.ts)、[src/byos/index.ts](../../../../src/byos/index.ts)、[src/hooks/useByosAuth.ts](../../../../src/hooks/useByosAuth.ts)、[src/vite-env.d.ts](../../../../src/vite-env.d.ts)（`VITE_WEBDAV_*`）および関連テストから WebDAV 分岐を削除する。
- **設定 UI の整理（[src/components/modal/SettingsModal.tsx](../../../../src/components/modal/SettingsModal.tsx), [src/components/modal/SettingsStorageTab.tsx](../../../../src/components/modal/SettingsStorageTab.tsx)）**
  - プロバイダ選択および WebDAV 用入力フォーム・バリデーションを削除する。
- **既存設定の安全なフォールバック**
  - `localStorage` 上の既存 `ByosConfig` に `provider: 'webdav'` が残っていた場合は、読み込み時にエラーにせず `local` モード（またはデフォルトプロバイダ）へ安全にフォールバックさせる。
- **ドキュメントの同期**
  - [docs/design_spec.md](../../../../docs/design_spec.md) および関連ドキュメントから WebDAV に関する記述を除去する。

## 完了条件

- コードベースおよびドキュメントから WebDAV プロバイダ関連の実装・設定項目が除去されていること。
- `localStorage` に旧 `provider: 'webdav'` 設定が残っていても読み込み時にクラッシュせずフォールバックすること（単体テストで確認）。
- `npm test` および `npm run build` がパスすること。
