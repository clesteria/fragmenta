# Task 01: 競合解消（リモート優先）時の decks 保持修正

## 目的

BYOS の競合解消でリモート優先（`acceptRemoteSnapshot`）を選択した際に、リモートの `decks` が `conflict` 結果・UI 状態・スナップショット保存の各段階で抜け落ちる問題を修正する。

## 要件・仕様

- **`conflict` 結果からスナップショット保存までの `decks` 受け渡し**
  - `src/repositories/byosNoteRepository.ts` の `TransactionResult`（`conflict` 分岐）へ `remoteDecks?: Deck[]`（または `decks` 相当）を追加し、`executePushPendingChanges` の競合検知時および `RemoteConflictError` 捕捉時に `pulled.decks` / `latest.decks` を落とさずに返す。
  - `src/stores/byosSyncStore.ts` で受け取ったリモート `decks` を保持し、`acceptRemoteConflict` へ渡す。
  - `src/stores/notesStore.ts` の `acceptRemoteConflict` で `repo.acceptRemoteSnapshot` へリモート `decks` を渡し、`setDecks` で UI 状態も更新する。
  - `ByosNoteRepository.acceptRemoteSnapshot` で `snapshotStore.save` へリモート最新の `decks` を保存する（ローカルの `previousRecord?.decks` を残す対応はリモート優先解消の意図に反するため行わない）。
- **回帰テスト**
  - `src/repositories/byosNoteRepository.test.ts` 等に、`conflict` 返却および `acceptRemoteSnapshot` 実行後にリモートの `decks` が保持・更新される回帰テストを追加する。

## 完了条件

- 競合解消（リモート優先）後に、`SnapshotRecord.decks` および UI 状態の `decks` がリモート最新値で更新されること。
- `npm test` および `npm run build` がパスすること。
