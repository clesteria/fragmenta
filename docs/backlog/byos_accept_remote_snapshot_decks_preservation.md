# 競合解消（リモート優先）時の decks 保持修正

- **想定区分（目安）**: PATCH

## 概要

BYOS の競合解消でリモート優先（`acceptRemoteSnapshot`）を選択した際に、リモートの `decks` が `conflict` 結果・UI 状態・スナップショット保存の各段階で抜け落ちる問題を修正する。

## 現状と課題

- `RemotePullResult`（`src/byos/remoteStorage.ts`）は `decks?: Deck[]` を返しているが、`src/repositories/byosNoteRepository.ts` の `executePushPendingChanges` における `conflict` 返却（競合検知時および `RemoteConflictError` 捕捉時）で `pulled.decks` / `latest.decks` が落とされている。
- `src/repositories/byosNoteRepository.ts` の `ByosNoteRepository.acceptRemoteSnapshot` は `remoteNotes` と `remoteRevision` のみを受け取り、`snapshotStore.save` へ `decks` を渡していない。`workspace` は `previousRecord?.workspace` から引き継がれる一方、`decks` はスナップショットから消失する。
- 呼び出し元の `src/stores/notesStore.ts` の `acceptRemoteConflict`（および `src/stores/byosSyncStore.ts` からの受け渡し）も `decks` を扱っておらず、`setDecks` を呼んでいないため UI 状態側の `decks` もリモートと同期されない。

## 対応方針

- `pulled.decks` / `latest.decks` を `TransactionResult` の `conflict` 分岐 → `src/stores/byosSyncStore.ts` → `src/stores/notesStore.ts` の `acceptRemoteConflict`（`setDecks` を含む）→ `ByosNoteRepository.acceptRemoteSnapshot` まで一貫して受け渡し、リモート最新の `decks` でスナップショットおよび UI 状態を更新する（`previousRecord?.decks` を残す対応はリモート優先解消の意図に反するため行わない）。
- `src/repositories/byosNoteRepository.test.ts` 等に、`conflict` 返却および `acceptRemoteSnapshot` 実行後にリモートの `decks` が保持・更新される回帰テストを追加する。
