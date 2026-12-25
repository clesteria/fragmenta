# ローカルデータの IndexedDB SnapshotStore 統合

- **想定区分（目安）**: MINOR

## 概要

ローカルモード（`LocalNoteRepository`）が `localStorage` に保存している `notes` / `tags` / `decks` を、BYOS 側ですでに使用している `IndexedDbSnapshotStore`（`SnapshotRecord` の `ExportedNote[]` + `decks` 形式）へ統合し、ユーザーデータの保存基盤とデータ表現を 1 系統に揃える。

## 現状と課題

- 現状の保存先が分かれている:
  - BYOS ワークスペースは `notes` / `decks` を `IndexedDbSnapshotStore`（`src/storage/snapshotStore.ts`）、画像を `IndexedDbImageStore`（`src/storage/imageStore.ts`）に保存しており、`localStorage` は設定・認証・ワークスペース一覧などの小さなメタデータのみに使っている。
  - ローカル専用ワークスペース（`src/repositories/localNoteRepository.ts`）のみ、`notes` / `tags` / `decks` の 3 キーを `localStorage` に `StoredNote`（`tagIds` 参照）形式で保存している。
- `MAX_NOTE_CONTENT_LENGTH = 256`（`MAX_NOTE_RAW_LENGTH = 2,048`）のため、現実的な 1 カード平均はメタデータ込みで約 350〜650 文字程度であり、ローカルのみでも数千〜1 万枚規模にならない限り 5MB 上限には触れにくい。
- ただし、プログラム・アプリの設計としては「ユーザーデータは IndexedDB、設定・認証・選択状態は `localStorage`」という責務境界が妥当であり、現状は二重のデータ形式・二重の永続化処理（`LocalNoteRepository` の `tagIds` 解決、`protectedImages.ts` の `collectLocalStorageImageIds`、`workspacesStore.ts` の削除・ID 変更時分岐）が残っている。
- `IndexedDbSnapshotStore` の DB 名が `fragmenta_byos_v1` になっており、ローカルと共用する名称に合わず、本来 `DB_VERSION` で管理すべき `v1` サフィックスも付いている。

## 対応方針

### 基本設計（単純置換ではなく `SnapshotStore` への統合）

- `localStorage` の 3 キー構成と `StoredNote`（`tagIds` 参照）を残したまま IndexedDB へ移す単純置換は行わず、既存の `SnapshotStore`（`ExportedNote[]` + `decks`）をローカルモードでも共用する。
- `LocalNoteRepository` から `StoredNote` / `tagIds` 解決・`cleanupUnusedTags`・`hydrateNotes`・3 キー読み書きを廃止し、BYOS 側と同じ `hydrateExportedNotes` / `toExportedNotes` を共用する。
- `SnapshotRecord` のローカル保存時は `revision: null` とし、BYOS 専用フィールドは既存の optional 定義をそのまま流用する。
- `IndexedDbSnapshotStore` の DB 名を `fragmenta_byos_v1` から `fragmenta_snapshots` へ変更する。今後のスキーマ変更は DB 名ではなく `DB_VERSION` のインクリメントと `onupgradeneeded` で管理する。

### マイグレーション不要の前提

> [!NOTE]
> アプリ全体のマイグレーション非保証方針・バージョンアップ時のバックアップ注釈・デモ環境の注意事項の明記は [no_migration_guarantee_and_demo_disclaimer.md](./no_migration_guarantee_and_demo_disclaimer.md) に切り出している。

- アプリ全体の方針として、処理上での自動マイグレーションは担保しないため、**既存の `localStorage` や旧 DB（`fragmenta_byos_v1`）からの自動マイグレーション処理は実装しない**。
- デプロイ前に、必要なワークスペースのエクスポートを完了し、BYOS 側に未同期変更（`hasPendingChanges: true`）がないことを確認したうえで、適用後にインポートおよび再同期で復元する運用とする。
- 旧 DB（`fragmenta_byos_v1`）に対する `indexedDB.deleteDatabase` 等の自動削除コードは実装しない（一度限りの後始末のために分岐コードを残さないため）。ブラウザ上に残る旧 DB は放置し、必要に応じて手動削除またはサイトデータ消去で対応する。

### 実装時に特に注意すべき点

- **スナップショットキーの衝突回避**:
  - `getByosSnapshotKey`（`src/byos/config.ts`）は `${config.provider}:...` および `s3:...` 形式のキーを生成する。
  - ローカル側は `local:<workspaceId>` のような専用プレフィックスに固定し、同一オブジェクトストア内でのキー衝突を防ぐ。
- **画像保護条件の分離（`src/repositories/protectedImages.ts`）**:
  - `collectLocalStorageImageIds` を廃止して 1 つの `for (const ws of workspaces)` ループに統合するが、**保護条件はローカルと BYOS で必ず分ける**。
    - ローカルワークスペース: リモート側にデータがなく削除すると復旧不能なため、非アクティブでも**常に保護対象**にする。
    - BYOS ワークスペース: リモート側から再取得できるキャッシュのため、従来通り `isCurrentWorkspace || snap.hasPendingChanges` のみ保護対象にする（BYOS も常時保護にすると 50MB の LRU キャッシュ退避が効きにくくなり、別端末で削除された画像のキャッシュが残り続ける）。
  - なお、`evictLru` は `ByosNoteRepository` のみから呼ばれ、ローカル画像は常に保護対象となるため、ローカルオンリーで画像が 50MB を超えても既存画像は削除されない。
- **ワークスペース削除・ID 変更時のキー解決（`src/stores/workspacesStore.ts`）**:
  - 削除・ID 変更時の `localStorage` 専用分岐を `snapshotStore` の操作へ統一する際、ローカル（`local:<id>`）と BYOS（`getByosSnapshotKey(...)`）のキー解決を取り違えないこと。
- **`LocalNoteRepository` 呼び出し元の追従**:
  - `src/stores/noteRepositoryStore.ts` だけでなく、`src/stores/byosAuthStore.ts` および `src/repositories/dataTransfer.ts` の `new LocalNoteRepository(...)` でも `snapshotStore` 引数（または既定の `new IndexedDbSnapshotStore()`）の整合を取る。
- **E2E / ベンチシードの追従**:
  - `e2e/modals-and-shortcuts.spec.ts` および `e2e-bench/seed.ts` で `localStorage` へ `fragmenta_notes_*` / `fragmenta_tags_*` / `fragmenta_decks_*` を直接投入している箇所を、IndexedDB（`fragmenta_snapshots`）ベースへ更新する。

### 検証

- `src/repositories/localNoteRepository.test.ts` を `SnapshotStore`（`InMemorySnapshotStore` / `IndexedDbSnapshotStore`）ベースへ更新し、CRUD・デッキ保存・初期シード・孤立画像削除を確認する。
- `src/repositories/protectedImages.test.ts` で、ローカル（非アクティブでも常時保護）と BYOS（`isCurrentWorkspace || snap.hasPendingChanges` のみ保護）の条件分離、および孤立画像 GC の挙動を確認する。
- `src/stores/workspacesStore.ts` の関連テストで、ローカル・BYOS それぞれの削除・ID 変更時のキー解決とデータ削除を確認する。
