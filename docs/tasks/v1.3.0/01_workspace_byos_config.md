# Task 01: ワークスペース単位の BYOS 接続設定モデルとリポジトリ解決基盤

## 目的

アプリ全体で単一だった BYOS 接続設定（`ByosConfig`）をワークスペース単位の個別設定へ移行し、アクティブワークスペースの設定に応じてローカル / GitLab / S3 のリポジトリを生成・同期できる基盤を構築する。

## 要件・仕様

- **ワークスペース単位の接続設定モデル**
  - `src/types/workspace.ts` および `src/byos/config.ts` 等を見直し、各ワークスペースごとにプロバイダ種別（ローカル / GitLab / S3）および接続先情報を持たせる。
  - ワークスペース一覧および各ワークスペースの接続先設定はブラウザの `localStorage` 完結とし、リモート側へ別接続先の一覧を同期しない。
  - 既存の単一リポジトリ（`workspaces.json`）構成からの自動マイグレーションは実施しない。
- **ワークスペース ID の自動採番・不変化**
  - ワークスペース ID はアプリ側でランダム文字列（`0-9a-z` の 12 文字、`crypto.getRandomValues` 使用）を自動採番し、作成後の変更は不可とする。
- **リモート保存パスとデータスキーマ（`version: 3`）**
  - GitLab / S3 互換の保存パスを `<workspace_id>/notes.json` および `<workspace_id>/images/<image_id>.webp` に固定し、設定上の `filePath` / `s3Prefix`（および対応する環境変数 `VITE_GITLAB_FILE_PATH` / `VITE_S3_PREFIX`）を廃止する。
  - `notes.json` のスキーマバージョンを `version: 3` とし、そのワークスペース自身の表示・識別メタ情報（`id`, `name`, `icon`, `showNoteDate`, `noteDateFormat`, `readOnlySortBy`。`byosConfig`・`updatedAt`・`syncFilePath` は除外）を含める。
  - 単体ワークスペースのエクスポート JSON も同様に `version: 3` とし、`byosConfig` を含めない。
- **認証情報の再利用**
  - 各ワークスペース用に入力した認証情報（GitLab OAuth / S3 キー）について、既に認証済みの接続先・アカウント情報と一致する場合は再ログイン画面等を省略してトークンを再利用する。
- **公開モード（`.env` ビルド）の扱い**
  - 公開用ワークスペースの接続先と対象ワークスペース ID（`VITE_PUBLIC_WORKSPACE_ID`、既定 `'default'`）を `.env` に指定する。未設定または設定ミス時は公開モードとして動作させず、デプロイ後にアプリ上で警告を表示する。

## 完了条件

- ワークスペースごとに異なるデータストア種別・接続先を設定して `<workspace_id>/notes.json`（`version: 3`）および `<workspace_id>/images/<image_id>.webp` の読み書き・同期ができること。
- 同一認証情報のワークスペース間で再ログインが省略されること。
- `npm test` および `npm run build` がパスすること。
