# Task 02: BYOS 部分失敗（RemotePartialSyncError）再試行時の不要画像削除漏れ修正

## 目的

S3 互換ストレージ等の非原子同期で `RemotePartialSyncError` が発生した後の再試行において、削除に失敗したリモート画像が DELETE 対象から外れて孤立するバグを修正する。

## 要件・仕様

- **再試行時の不要画像 DELETE 再実行**
  - `src/byos/s3Storage.ts` の `commitBatch` は「画像 PUT → JSON PUT 成功（新リビジョン確定）→ 不要画像 DELETE」の順で実行し、DELETE 失敗時のみ `RemotePartialSyncError` を送出する。
  - `src/repositories/byosNoteRepository.ts` の `executePushPendingChanges` では `RemotePartialSyncError` 発生時に `syncedImageIds` を旧状態のまま残し、`revision` / `baseRevision` のみ更新して `hasPendingChanges = true` を維持しているが、再試行時は `pulled.revision !== null` の場合に `collectReferencedImageIds(pulled.notes)` のみで `remoteImageSet` を組み立てているため、削除対象画像が DELETE から漏れる。
  - `RemotePartialSyncError` 発生後の再試行時に、失敗した不要画像の DELETE が再実行されるように `remoteImageSet` の算出（または未削除画像 ID の保持・参照）を修正する。あわせて再試行前に競合解消・破棄へ遷移した場合の整合性も確認する。
  - なお、`stagedRemoteImageIds` を空にする処理および `rollbackStagedRemoteImages` のベストエフォート握りつぶしは設計意図通りのため変更対象外とする。
- **回帰テスト**
  - `src/repositories/byosNoteRepository.test.ts` に、画像削除を伴う `RemotePartialSyncError` 発生後に再試行し、失敗していた画像 DELETE が再実行されて収束することを確認する回帰テストを追加する。

## 完了条件

- 画像削除を伴う `RemotePartialSyncError` 発生後の再試行で、削除に失敗した不要リモート画像の DELETE が再実行され、収束すること。
- `npm test` および `npm run build` がパスすること。
