# Task 02: iOS WebKit 環境における IndexedDB 画像キャッシュ読み取り不具合の修正

## 目的

iOS WebKit（Safari / iOS 版 Brave）環境で、BYOS（GitLab 連携）やローカル保存モードのキャッシュ画像を再表示した際、画像が読み取れず破損アイコン表示になる不具合を解消する。

## 原因概要

`IndexedDbImageStore.get()` において、`lastAccessedAt` 更新のために `readwrite` トランザクション内で取得したレコードの `rec.blob` をそのまま `store.put()` で同一キーへ書き戻している。iOS WebKit の IndexedDB では、IndexedDB 由来の `Blob` 参照をそのまま `put` で上書きするとバックエンド参照が無効化され、返却された `Blob` が読み取り不能になる。

## 要件・仕様

- **`ArrayBuffer` + `mimeType` ベースでの保存・読み出し（安全・軽量な対策）**
  - `DB_VERSION = 1` および単一オブジェクトストア構成は維持し、スキーマ変更・マイグレーションに伴うリスクを避ける。
  - `IndexedDbImageStore.save()` では、トランザクション開始前に `await blob.arrayBuffer()` でバイナリ化し、`buffer: ArrayBuffer` と `mimeType: string`（未指定時は `'image/webp'`）を保存する。
  - `IndexedDbImageStore.get()` では、`rec.buffer` が存在する場合は `new Blob([rec.buffer], { type: rec.mimeType || 'image/webp' })` としてメモリ上の純粋な `Blob` を新規生成して返す。
- **既存キャッシュデータの後方互換（ローカル保存モード保護）**
  - 旧形式の `rec.blob` のみを持つレコードを読み出した場合は、ローカル保存モードの既存画像を失わないよう `rec.blob` をそのまま返す（あるいは旧 `rec.blob` 形式のレコードに対しては `rec.blob` を含む `store.put` による書き戻しを行わない）。
  - BYOS モードで万一破損済みの旧レコードが残っていた場合も、キャッシュ削除または再連携・再取得で新形式へ自然移行できるようにする。
- **`useNoteImage` の防御的クリーンアップ**
  - `loadBlob` が `null` を返した場合や例外発生時に確実に `setObjectUrl(null)` されるよう整理する。

## エッジケース・制約

- `await blob.arrayBuffer()` は必ず `db.transaction()` を開始する前に完了させ、IndexedDB の `TransactionInactiveError` を防ぐこと。
- `evictLru()` におけるサイズ計算は `rec.sizeBytes ?? rec.buffer?.byteLength ?? rec.blob?.size ?? 0` とし、旧形式・新形式の混在時でも安全に動作すること。
- 既存の `ImageStore` インターフェースおよび `InMemoryImageStore` の単体テストを壊さないこと。

## 完了条件

- `IndexedDbImageStore` の保存・取得が `ArrayBuffer` ベース（旧 `rec.blob` 後方互換付き）へ移行され、iOS WebKit 環境でフィルタ切替・再マウント後もキャッシュ画像が正常に表示されること。
- 既存テストおよび新規追加する互換・LRU テストがすべてパスすること。
