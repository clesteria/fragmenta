# WebDAV ストレージプロバイダ対応の削除

## 概要

外部ストレージ連携（BYOS）から WebDAV プロバイダ対応を削除し、対応範囲を GitLab と S3 互換ストレージ（MinIO 等を含む）に絞り込むことで、設定 UI・認証分岐・テストの保守コストを削減する。

## 現状と課題

- セルフホスト利用者は MinIO 等の S3 互換ストレージを利用できるケースが多く、WebDAV は作者自身も実利用・実機メンテナンスを行っていない。
- WebDAV は認証必須で未認証の公開閲覧モードを持たないため、今後の公開機能（公開 Ready 判定やパーマリンク等）との一貫性を保つうえで例外分岐になりやすい。
- 関連実装・設定・分岐が以下の複数レイヤに横断しており、BYOS 周りの改修時に検証範囲が広がっている：
  - [src/byos/webdavStorage.ts](../../src/byos/webdavStorage.ts)（`WebDavStorageProvider`）および [src/byos/webdavStorage.test.ts](../../src/byos/webdavStorage.test.ts)
  - [src/byos/config.ts](../../src/byos/config.ts)（`RemoteProviderType`、`webdav*` 設定・資格情報フィールド、`hasWebDavCredentials`）
  - [src/byos/authClient.ts](../../src/byos/authClient.ts)（`webdavAuthClient`）・[src/byos/providerFactory.ts](../../src/byos/providerFactory.ts)・[src/byos/index.ts](../../src/byos/index.ts)
  - [src/hooks/useByosAuth.ts](../../src/hooks/useByosAuth.ts)
  - [src/components/modal/SettingsModal.tsx](../../src/components/modal/SettingsModal.tsx)・[src/components/modal/SettingsStorageTab.tsx](../../src/components/modal/SettingsStorageTab.tsx)
  - [src/vite-env.d.ts](../../src/vite-env.d.ts)（`VITE_WEBDAV_*`）および関連テスト群

## 対応方針

- WebDAV プロバイダ実装（`webdavStorage.ts` / `webdavStorage.test.ts`）と関連する `webdav*` 設定項目・型定義・環境変数・認証クライアント・設定 UI を削除する。
- `localStorage` 上の既存 `ByosConfig` に `provider: 'webdav'` が残っていた場合は、読み込み時に壊れないよう `local` モード（またはデフォルトプロバイダ）へ安全にフォールバックさせる。
- [docs/design_spec.md](../../docs/design_spec.md) および README 等のドキュメントから WebDAV に関する記述を除去する。
