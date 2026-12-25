# Task 02: Local / BYOS リポジトリ共通ドメイン適用ロジックの関数合成への抽出

## 目的

[Task 01](./01_local_notes_indexeddb_snapshot_unification.md) で `LocalNoteRepository` の内部表現を `ExportedNote[]` + `Deck[]` へ揃えた後、`src/repositories/localNoteRepository.ts` と `src/repositories/byosNoteRepository.ts` で重複しているドメイン変換・検証・修復手順を純粋関数ヘルパーとして抽出し、関数合成（Composition）で共用する。

## 要件・仕様

- **設計方針**
  - 継承ベース（`abstract class`）の Template Method は採用せず、純粋関数ヘルパーによる関数合成で共用する。
  - `LocalNoteRepository` / `ByosNoteRepository` は永続化先差分（ローカル `SnapshotStore` 保存 vs `SnapshotStore` + リモート差分同期・競合検知）に集中させる。
- **配置先**
  - 既存の個別純粋関数（`rescueStoredNotes`, `deleteNotesAndCleanLinks`, `relinkNotesOnDelete`, `getNextMinSortOrder`, `replaceTagInDecks`, `cleanupTagFromDecks`, `wouldCreateCycle`, `validateNoteContent`, `normalizeDecks`）は `src/domain/` に配置済みのものをそのまま利用する。
  - 今回抽出する対象は `LocalNoteRepository` / `ByosNoteRepository` の双方でしか使わないリポジトリ操作手順（`CreateNoteInput` / `UpdateNoteInput` 等の入力から `ExportedNote[]`・`Deck[]`・修復警告を更新する処理）のため、`src/repositories/` 配下のヘルパーモジュール（例: `src/repositories/noteOperations.ts`）に配置する。
  - 将来他層から再利用される純粋規則が出た場合のみ `src/domain/` へ移す。
- **共通化対象と固有として残す対象の境界**
  - 共通化対象:
    - `rescueStoredNotes` 適用と修復警告の収集
    - CRUD（`createNote` / `createLinkedNote` / `updateNote` / `deleteNote`）
    - 一括操作（`bulkAddTag` / `bulkRemoveTag` / `bulkUpdateColor` / `bulkUpdatePinned` / `bulkDeleteNotes` / `updateNoteOrders`）
    - タグ操作（`deleteTags` / `renameTag` / `getAllTags`）における `ExportedNote[]`・`Deck[]` 変換
  - 固有として残す対象:
    - `ByosNoteRepository`: リモート同期・競合検知・`stagedRemoteImageIds`・`pendingRemoteDeleteImageIds`・LRU 退避
    - `LocalNoteRepository`: 初期サンプルシード投入
- **純粋 TypeScript 層の維持**
  - `src/repositories/` の `solid-js`・UI 層非依存を維持する。

## 完了条件

- `LocalNoteRepository` と `ByosNoteRepository` の重複ドメイン適用処理が `src/repositories/` 配下の共通ヘルパーへ抽出されていること。
- 既存の `src/repositories/localNoteRepository.test.ts` / `src/repositories/byosNoteRepository.test.ts` で回帰がなく、抽出したヘルパーの単体テストが追加・パスすること。
- `npm test` および `npm run build` がパスすること。
- リポジトリ層の変更に伴う対象範囲の `--project=blink` E2E がパスすること。
