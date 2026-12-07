# Task 02: インポートデータ（ZIP / JSON）のサイズ上限・パス・MIME 検証強化

## 目的

`src/domain/importData.ts` における ZIP アーカイブおよび JSON ファイルのインポート処理について、リソース枯渇（Zip Bomb / メモリ枯渇）対策、パストラバーサル対策、および画像 MIME 検証の一貫性強化を行う。

## 要件・仕様

- **ZIP インポートのサイズ・エントリ数上限チェック（`parseImportedRepositoryZip`）**
  - 静的 SPA のメモリキャッシュ前提を超える規模を弾く基準として、圧縮後 ZIP ファイルサイズ上限（100 MB）、展開後総バイト数上限（500 MB）、最大エントリ数上限（10,000 件）を設け、超過時は明示的なエラーを送出する。
- **ID・パスのバリデーション強化（`normalizeImportedWorkspaceMeta` 等）**
  - `meta.id` に対して `validateWorkspaceId`（`src/domain/workspace.ts`）相当の文字種・予約語・`..` 検証を適用する。
  - `meta.syncFilePath` や `imageId` に `..` や先頭スラッシュ等のパストラバーサル文字列が含まれる場合は拒否する。
  - 不正値検出時はフォールバックやスキップを行わずエラー中断（Fail-Close）とし、破損データの手動修復の助けになるよう、エラーメッセージに対象箇所（ワークスペース ID、ファイルパス、`imageId`、エントリ名等）を含める。
- **画像 Data URI の MIME 検証統一（`dataUriToBlob`）**
  - `ALLOWED_IMAGE_MIME_TYPES`（`src/domain/image.ts`：JPEG / PNG / WebP / GIF）以外の MIME タイプ（`image/svg+xml`, `text/html` 等）を拒否し、対象箇所（ノート ID や `imageId` 等）が分かるエラーを送出する。
- **単体テストの追加**
  - サイズ上限超過、不正な `meta.id` / `syncFilePath` / `imageId`、非許可 MIME タイプの Data URI を弾くテストを追加する。

## 完了条件

- 制限を超過する ZIP や不正な ID・パス・MIME を含むインポートデータがエラーまたは拒否として処理されること。
- `npm test` および `npm run build` がパスすること。
