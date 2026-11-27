# Task 09: データエクスポート仕様の刷新（単一 JSON＋Base64 画像 / リポジトリ構成 ZIP）

## 目的

現在の不完全なエクスポート（画像欠落・`tag_configs` 欠落）を廃止し、単一ワークスペースの持ち運び用 JSON（Base64 画像埋め込み）と、GitLab リポジトリ同期構成をそのままアーカイブする完全バックアップ用 ZIP の 2 形式へ刷新する。

## 要件・仕様

- **既存エクスポート仕様の廃止（`src/domain/export.ts`）**
  - 従来の `Note[]` 配列のみの JSON エクスポートおよび Markdown ZIP エクスポート（`formatNoteMarkdown`, `buildMarkdownZipFiles`, `createMarkdownZipBlob` 等）を廃止する。
- **新 JSON エクスポート（現在のワークスペース単体）**
  - 現在開いているワークスペースのデータ（`notes`, `tag_configs`, ワークスペースメタ情報）を JSON 化する。
  - 付箋に添付された画像（`image_id`）がある場合は、`ImageStore`（または現在の `getImageBlob`）から取得した画像を Base64（Data URI）として JSON 内に埋め込む。
- **新 ZIP エクスポート（GitLab リポジトリ連携構成ミラー）**
  - GitLab 連携時に Push するディレクトリ構成（`workspaces.json`, `data/<workspace_id>.json`, `images/<workspace_id>/<image_id>.webp`）をそのまま ZIP 化する。
  - 画像は Base64 化せずバイナリファイル（`.webp`）のまま ZIP に格納する。
- **UI 更新（`SettingsModal.tsx` / `App.tsx`）**
  - 「一般・データ」タブのエクスポートボタン表記を新仕様に合わせて更新する（例: 「ワークスペース JSON」「完全バックアップ ZIP」等）。

## エッジケース・制約

- 画像が取得できない付箋がある場合はエラーで全体を止めず、当該画像をスキップしてエクスポートを継続すること。
- エクスポート関連の単体テスト（`export.test.ts`）を新仕様に合わせて更新・追加すること。

## 完了条件

- 単一ワークスペース JSON（Base64 画像含む）とリポジトリ構成 ZIP（全ワークスペース＋WebP 画像ファイル）がダウンロードでき、テストとビルドがパスすること。
