# Task 07: 環境変数名の整理（`VITE_BYOS_` プレフィックスの廃止）

## 目的

一般的でない「BYOS」という用語を環境変数名から排除し、利用者が `.env` や静的ホスティング環境で直感的に理解・設定できる命名規則へ統一する。

## 要件・仕様

- **環境変数名・モード値・UI 表記の変更（`.env.example`, `src/byos/config.ts`, `src/vite-env.d.ts`, `SettingsModal.tsx`）**
  - 共通設定：
    - `VITE_BYOS_MODE` → `VITE_STORAGE_MODE`（値も `'byos'` から `'remote'` へ変更。`StorageMode = 'local' | 'remote'` に統一し、既存の `localStorage` に保存された `'byos'` 値は読み込み時に `'remote'` へ自動移行する）
    - `VITE_BYOS_PROVIDER` → `VITE_STORAGE_PROVIDER`
  - UI 表記の整理：
    - `SettingsModal.tsx` の `外部ストレージ（BYOS）` 表記から `（BYOS）` を削除する（`sampleData.ts` 内の表記は Task 08 で整理）。
  - GitLab 用：
    - `VITE_BYOS_GITLAB_URL` → `VITE_GITLAB_URL`
    - `VITE_BYOS_PROJECT_ID` → `VITE_GITLAB_PROJECT_ID`
    - `VITE_BYOS_BRANCH` → `VITE_GITLAB_BRANCH`
    - `VITE_BYOS_FILE_PATH` → `VITE_GITLAB_FILE_PATH`
    - `VITE_BYOS_CLIENT_ID` → `VITE_GITLAB_CLIENT_ID`
  - S3 互換用：
    - `VITE_BYOS_S3_ENDPOINT` → `VITE_S3_ENDPOINT`
    - `VITE_BYOS_S3_REGION` → `VITE_S3_REGION`
    - `VITE_BYOS_S3_BUCKET` → `VITE_S3_BUCKET`
    - `VITE_BYOS_S3_PREFIX` → `VITE_S3_PREFIX`
    - `VITE_BYOS_S3_FORCE_PATH_STYLE` → `VITE_S3_FORCE_PATH_STYLE`
    - `VITE_BYOS_S3_PUBLIC_URL` → `VITE_S3_PUBLIC_URL`
  - WebDAV 用：
    - `VITE_BYOS_WEBDAV_URL` → `VITE_WEBDAV_URL`
    - `VITE_BYOS_WEBDAV_ROOT` → `VITE_WEBDAV_ROOT`
    - `VITE_BYOS_WEBDAV_AUTH_TYPE` → `VITE_WEBDAV_AUTH_TYPE`
- **関連テスト・設定ファイル・README の整合**
  - `getDefaultByosConfig()` の読み込み処理および `.env.example` を新変数名へ更新する。
  - [README.adoc](README.adoc) に記載されている `VITE_BYOS_*` 表記も新変数名へ置き換える（なお、内部設計ドキュメントである [design_spec.md](docs/design_spec.md) 内の「BYOS」用語は除外・変更しない）。
  - `config.test.ts` で新環境変数名からの初期値読み込みを検証する。

## エッジケース・制約

- リリース前の整理であるため旧 `VITE_BYOS_*` へのフォールバックは残さず、新変数名へ一本化する。
- 内部モジュール名（`src/byos/`、`ByosConfig`）や `localStorage` キー名のリネームまでは含めない（既存ローカルデータとの互換を維持）。

## 完了条件

- コードベースおよび `.env.example` 上の環境変数名がすべて新命名規則に統一され、既存テスト・新規テスト・ビルドがすべてパスすること。
