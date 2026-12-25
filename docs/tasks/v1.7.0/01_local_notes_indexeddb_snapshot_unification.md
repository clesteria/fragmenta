# Task 01: ローカルデータの IndexedDB SnapshotStore 統合

## 目的

ローカルモード（`LocalNoteRepository`）が `localStorage` に保存している `notes` / `tags` / `decks` を、BYOS 側ですでに使用している `IndexedDbSnapshotStore`（`SnapshotRecord` の `ExportedNote[]` + `decks` 形式）へ統合し、ユーザーデータの保存基盤とデータ表現を 1 系統に揃える。

## 要件・仕様

- **基本設計（`SnapshotStore` への統合）**
  - `localStorage` の 3 キー構成と `StoredNote`（`tagIds` 参照）を残したまま IndexedDB へ移す単純置換は行わず、既存の `SnapshotStore`（`ExportedNote[]` + `decks`）をローカルモードでも共用する。
  - `LocalNoteRepository` から `StoredNote` / `tagIds` 解決・`cleanupUnusedTags`・`hydrateNotes`・3 キー読み書きを廃止し、BYOS 側と同じ `hydrateExportedNotes` / `toExportedNotes` を共用する。
  - `SnapshotRecord` のローカル保存時は `revision: null` とし、BYOS 専用フィールドは既存の optional 定義をそのまま流用する。
  - `IndexedDbSnapshotStore`（`src/storage/snapshotStore.ts`）の DB 名を `fragmenta_byos_v1` から `fragmenta_snapshots_v1` へ変更する。今後のスキーマ変更は DB 名ではなく `DB_VERSION` のインクリメントと `onupgradeneeded` で管理する。
- **スナップショットキーの衝突回避と配置**
  - `getByosSnapshotKey`（`src/byos/config.ts`）が `${config.provider}:...` および `s3:...` 形式のキーを生成するため、ローカル側は `local:<workspaceId>` 形式の専用プレフィックスに固定する。
  - `local:<workspaceId>` を生成する関数（例: `getLocalSnapshotKey`）は `src/storage/snapshotStore.ts` に配置し、`LocalNoteRepository` / `workspacesStore.ts` / `protectedImages.ts` から共通利用する。
  - `src/repositories/localNoteRepository.ts` および `src/repositories/index.ts` から `getLocalWorkspaceStorageKeys` を除去する。
- **マイグレーション非実装の前提**
  - 既存の `localStorage` や旧 DB（`fragmenta_byos_v1`）からの自動マイグレーション処理、および旧 DB に対する `indexedDB.deleteDatabase` 等の自動削除コードは実装しない（マイグレーション非保証方針・注意事項は `v1.6.3` で実装済み）。
  - デプロイ前に必要なワークスペースのエクスポートおよび未同期変更なしを確認し、適用後にインポート・再同期で復元する運用とする。
- **画像保護条件の分離と不要オプション整理（`src/repositories/protectedImages.ts`）**
  - `collectLocalStorageImageIds` を廃止して 1 つの `for (const ws of workspaces)` ループに統合するが、保護条件はローカルと BYOS で必ず分ける。
    - ローカルワークスペース: リモート側にデータがなく削除すると復旧不能なため、非アクティブでも常に保護対象にする。
    - BYOS ワークスペース: リモート側から再取得できるキャッシュのため、従来通り `isCurrentWorkspace || snap.hasPendingChanges` のみ保護対象にする。
  - `localStorage` 直接走査の廃止に伴い、`GetProtectedImageIdsOptions` の `storage` オプションおよび `protectedImages.test.ts` の `localStorage` 破損時スキップテストを削除する。
- **呼び出し元・ワークスペース管理・インポート経路の追従**
  - `src/stores/workspacesStore.ts`: 削除・ID 変更時の `localStorage` 専用分岐を `snapshotStore` の操作へ統一し、ローカル（`getLocalSnapshotKey`）と BYOS（`getByosSnapshotKey`）のキー解決を取り違えないようにする。
  - `src/stores/noteRepositoryStore.ts` / `src/stores/byosAuthStore.ts` / `src/repositories/dataTransfer.ts`: `new LocalNoteRepository(...)` へ `snapshotStore` 引数（または既定の `new IndexedDbSnapshotStore()`）を渡す整合を取る。
  - `src/repositories/dataTransfer.ts` の `RestoreImportedDataToLocalOptions` と呼び出し元の `src/stores/dataTransferStore.ts` に `snapshotStore` を追加し、`src/repositories/dataTransfer.test.ts` を追従する。
- **E2E / ベンチシード・設計書の追従**
  - `e2e/modals-and-shortcuts.spec.ts` および `e2e-bench/seed.ts` で `localStorage` へ `fragmenta_notes_*` / `fragmenta_tags_*` / `fragmenta_decks_*` を `StoredNote`（`tagIds`）形式で直接投入している箇所を、`ExportedNote[]` + `decks` の `SnapshotRecord` 形式（IndexedDB `fragmenta_snapshots_v1`）へ更新する。
  - `e2e/modals-and-shortcuts.spec.ts` の `addInitScript` は、IndexedDB の非同期書き込みとアプリ起動時の読み込みが競合しない投入方法へ切り替える。
  - `docs/design_spec.md` の `LocalNoteRepository`（`localStorage`）前提の記述を IndexedDB（`SnapshotStore`）前提へ更新する。
- **純粋 TypeScript 層の維持**
  - `src/repositories/`・`src/storage/` の `solid-js`・UI 層非依存を維持する。

## 完了条件

- `LocalNoteRepository` が `SnapshotStore`（`ExportedNote[]` + `decks`、`revision: null`）で動作し、`getLocalWorkspaceStorageKeys` および `localStorage` の 3 キー読み書きが残っていないこと。
- `IndexedDbSnapshotStore` の DB 名が `fragmenta_snapshots_v1` であり、ローカルキー生成関数が `src/storage/snapshotStore.ts` から共通利用されていること。
- `src/repositories/localNoteRepository.test.ts`、`src/repositories/protectedImages.test.ts`（ローカル常時保護 / BYOS 条件付き保護）、`src/repositories/dataTransfer.test.ts`、`src/stores/workspacesStore.test.ts` が更新・パスすること。
- `docs/design_spec.md` が新保存基盤と整合していること。
- `npm test` および `npm run build` がパスすること。
- 対象範囲の E2E（`e2e/modals-and-shortcuts.spec.ts` を含む `--project=blink`）がパスすること。
