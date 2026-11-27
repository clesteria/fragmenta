# Task 01: `publicJsonUrl` 機能の削除

## 目的

単一ファイル URL を想定した古い仕組みである `publicJsonUrl`（`VITE_BYOS_PUBLIC_URL`）を削除し、GitLab Public リポジトリ＋`projectId` 指定による公開閲覧へ一本化して、BYOS 設定・取得ロジックをシンプルにする。

## 要件・仕様

- **設定型・環境変数の整理（`src/byos/config.ts` / `.env.example` / `README.adoc` 等）**
  - `ByosConfig` から `publicJsonUrl` フィールドを削除し、`VITE_BYOS_PUBLIC_URL` の読み込み・保存処理を除去する。
  - `localStorage` に旧形式（`publicJsonUrl` あり）が保存されていてもエラーなく読み込めるようにする。
- **リモート取得ロジックの整理（`src/byos/remoteStorage.ts` / `remoteStorage.test.ts`）**
  - `pullFromPublicUrl` および `publicJsonUrl` 分岐（`pull`, `pullBinaryFile` 等）を削除する。
- **UI 整理（`src/components/modal/SettingsModal.tsx`）**
  - 「保存先・外部連携」タブから「公開データの URL（未ログインで閲覧する場合・任意）」入力欄を削除する。

## エッジケース・制約

- Public な GitLab リポジトリ＋`projectId` 指定による未ログイン閲覧専用モードが引き続き正常に動作すること。
- `README.adoc` や `.env.example` に残っている `VITE_BYOS_PUBLIC_URL` の記載もあわせて削除する。

## 完了条件

- `publicJsonUrl` / `VITE_BYOS_PUBLIC_URL` に関するコード・設定・UI が削除されていること。
- `npm test` および `npm run build` がエラーなく完了すること。
