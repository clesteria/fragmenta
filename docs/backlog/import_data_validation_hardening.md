# インポートデータ（ZIP / JSON）のサイズ上限・パス・MIME 検証強化

## 概要
`src/domain/importData.ts` における ZIP アーカイブおよび JSON ファイルのインポート処理について、リソース枯渇（DoS）対策とデータ整合性・形式検証を強化する。

## 現状と課題
- **Zip Bomb / メモリ枯渇対策の欠如**: `parseImportedRepositoryZip` に ZIP ファイルサイズ・展開後総バイト数・エントリ数の上限がなく、細工された圧縮ファイルでブラウザタブがクラッシュし得る。
- **ID・パスの検証不足**: `normalizeImportedWorkspaceMeta` が `meta.id` の空文字チェックのみを行っており、`validateWorkspaceId`（`src/domain/workspace.ts`）相当の文字種・予約語・`..` 検証をしていない。また `meta.syncFilePath` や `imageId` にパス区切り文字（`../` 等）が含まれていても弾かれない。
- **画像 Data URI の MIME 未検証**: `dataUriToBlob` が任意の MIME タイプ（`image/svg+xml` や `text/html` 等）を許容しており、画像アップロード時の `ALLOWED_IMAGE_MIME_TYPES` 制限（`src/domain/image.ts`）と一貫性がない。

## 対応方針
- ZIP インポート時に展開前後サイズおよびエントリ数の上限チェックを追加する。
- インポートデータの `meta.id`, `syncFilePath`, `imageId` に対して不正文字・パストラバーサル文字列を拒否するバリデーションを適用する。
- `dataUriToBlob` で `ALLOWED_IMAGE_MIME_TYPES`（JPEG / PNG / WebP / GIF）以外の MIME タイプを拒否する。
