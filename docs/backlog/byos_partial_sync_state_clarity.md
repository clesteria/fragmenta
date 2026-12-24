# BYOS 部分失敗（RemotePartialSyncError）再試行時の不要画像削除漏れ修正

- **想定区分（目安）**: PATCH

## 概要

S3 互換ストレージ等の非原子同期で `RemotePartialSyncError` が発生した後の再試行において、削除に失敗したリモート画像が DELETE 対象から外れて孤立するバグを修正する。

## 現状と課題

- `src/byos/s3Storage.ts` の `commitBatch` では「画像 PUT → JSON PUT 成功（新リビジョン確定）→ 不要画像 DELETE」の順で実行し、DELETE 失敗時のみ `RemotePartialSyncError` を送出する。
- このとき `src/repositories/byosNoteRepository.ts` の `executePushPendingChanges` は `syncedImageIds` を旧状態のまま残し、`revision` / `baseRevision` のみ更新して `hasPendingChanges = true` を維持している。
- しかし再試行時の `executePushPendingChanges` では、`pulled.revision !== null` の場合に `collectReferencedImageIds(pulled.notes)` のみで `remoteImageSet` を組み立てており、残しておいた `record.syncedImageIds` を参照していない。JSON はすでに更新済みのため `pulled.notes` に削除対象画像は含まれず、再試行しても画像 DELETE が再実行されないまま正常終了し、リモート上に不要画像が孤立する。
- 既存の `src/repositories/byosNoteRepository.test.ts` の部分失敗テストは画像削除を伴わない新規ノート作成でモックから `RemotePartialSyncError` を送出しているため、この欠陥を検知できていない。
- なお、`stagedRemoteImageIds` を空にする処理（JSON PUT 成功後は未確定画像ではないため）および `rollbackStagedRemoteImages` のベストエフォート握りつぶし（ローカル破棄・競合解消をブロックしないため）は設計意図通りであり、本課題の対象外とする。

## 対応方針

- `RemotePartialSyncError` 発生後の再試行時に、失敗した不要画像の DELETE が再実行されるように `remoteImageSet` の算出（または未削除画像 ID の保持・参照）を修正する。あわせて再試行前に競合解消・破棄へ遷移した場合の整合性も確認する。
- `src/repositories/byosNoteRepository.test.ts` に、画像削除を伴う `RemotePartialSyncError` 発生後に再試行し、失敗していた画像 DELETE が再実行されて収束することを確認する回帰テストを追加する。
