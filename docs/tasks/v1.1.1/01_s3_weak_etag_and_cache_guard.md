# Task 01: S3 互換ストレージの Weak ETag による If-Match 412 競合ループとキャッシュ不整合の解消

## 目的

Cloudflare R2 などの S3 互換ストレージで自動圧縮等により Weak ETag（`W/"..."`）が返却された際、更新・削除（`PUT` / `DELETE`）時の `If-Match` ヘッダー送信で必ず `412 PreconditionFailed` となり、通常更新・上書き保存・JSON インポートが失敗し続ける問題を解消する。あわせて、`If-None-Match` を指定しない通常取得（`pullRawFile`）でブラウザの HTTP キャッシュによる `304` 応答と古い `ETag` の混入を防ぐ。

## 要件・仕様

- **Weak ETag に対する `If-Match` 送信の抑止（`src/byos/s3Storage.ts`）**
  - Strong ETag を判定するヘルパー（`/^W\//i` で始まる Weak ETag および空文字列を除外）を追加する。
  - `putObject`（`action === 'update'`）および `deleteObject` において、`item.lastCommitId` が Strong ETag である場合のみ `If-Match` ヘッダーを付与し、`W/"..."` 等の Weak ETag の場合は `If-Match` を付与しない。
  - `pullRawFile` での `ETag` 取得およびポーリング時の `If-None-Match` 送信は従来通り Weak ETag を含めて維持する（`If-None-Match` は Weak comparison のため正常に機能する）。

- **通常取得時のブラウザキャッシュ抑止（`src/byos/s3Storage.ts`）**
  - `pullRawFile` の `fetchFn` 呼び出し時、`options.ifNoneMatch` が未指定の場合は `cache: 'no-store'` を指定し、ブラウザキャッシュによる古い `ETag` の再利用や意図しない `304` 応答を防ぐ。

- **単体テストの追加（`src/byos/s3Storage.test.ts`）**
  - `lastCommitId` が `W/"..."`（Weak ETag）の場合、`commitBatch` の `update` / `delete` で `If-Match` ヘッダーが付与されないことを検証する。
  - `lastCommitId` が Strong ETag（`"..."`）の場合は従来通り `If-Match` が付与され、`412` 応答時に `RemoteConflictError` が送出されることを検証する。
  - `pullRawFile` で `ifNoneMatch` 未指定時に `cache: 'no-store'` が渡されることを検証する。

## 完了条件

- Weak ETag（`W/"..."`）が返る S3 互換環境（Cloudflare R2 等）において、通常更新・競合上書き・JSON インポート時に `If-Match` 起因の `412` ループが発生しないこと。
- Strong ETag 環境での楽観的ロック（`If-Match` 送信と `412` 検知）および `If-None-Match` による更新検知が引き続き動作すること。
- `npm test` および `npm run build` がパスすること。
