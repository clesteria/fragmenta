# IndexedDB 接続の再利用による開閉オーバーヘッド削減

## 概要

`IndexedDbSnapshotStore`（[snapshotStore.ts](../../../src/storage/snapshotStore.ts)）および `IndexedDbImageStore`（[imageStore.ts](../../../src/storage/imageStore.ts)）が操作のたびに `indexedDB.open` と `db.close` を繰り返している実装について、`Promise<IDBDatabase>` をキャッシュして接続を再利用する案。

## 棄却理由（実装しない背景）

- **事象は事実だが実害が未確認**:
  - `IndexedDbSnapshotStore`（`load` / `save` / `clear`）および `IndexedDbImageStore`（`get` / `save` / `delete` / `listIds` / `evictLru`）が各操作ごとに `openDatabase()` / `openImageDatabase()` と `finally { db.close() }` を実行しているのは事実。
  - ただし現時点で、都度開閉に起因するボトルネックや体感遅延は実測・報告されていない。
- **接続キャッシュ導入による複雑さと不具合リスクの増加**:
  - 接続をキャッシュした場合、iOS Safari のバックグラウンド復帰後における無効化接続（`InvalidStateError`）への再接続リトライや、複数タブ・スキーマ更新時の `onversionchange` / `blocked` / `onclose` 制御が必要になる。
  - オープン失敗時に失敗した Promise をキャッシュに残さないためのリセット処理も必要になり、保守・検証コストが増える。
  - 単体テスト（[snapshotStore.test.ts](../../../src/storage/snapshotStore.test.ts)・[imageStore.test.ts](../../../src/storage/imageStore.test.ts)）は `beforeEach` で `vi.stubGlobal('indexedDB', new IDBFactory())` を使っており、モジュール単位でキャッシュするとテスト間の接続汚染回避も必要になる。
- **現行の都度開閉は構造的に安全**:
  - 現行実装は上記の接続無効化・複数タブ競合・キャッシュ汚染を構造的に防いでおり、実測上の問題が確認されない限り投資対効果が低い。
