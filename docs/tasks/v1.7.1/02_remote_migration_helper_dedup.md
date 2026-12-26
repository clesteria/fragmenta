# Task 02: `remoteMigration.ts` の重複ヘルパー関数を共通 `domain` 関数へ統合

## 目的

[remoteMigration.ts](../../../src/byos/remoteMigration.ts) に残っているローカルヘルパー `blobToBase64` および `toExportedNotesList` を既存の `src/domain/` 共通関数へ統合し、重複定義と微妙な仕様差を解消する。

## 要件・仕様

- **共通関数の利用**
  - [remoteMigration.ts](../../../src/byos/remoteMigration.ts) で `../domain` から `blobToBase64` と `toExportedNotes` を直接 import する（`src/domain/index.ts` で再エクスポート済み）。
  - `remoteMigration.ts` 内の重複定義 `blobToBase64` および `toExportedNotesList` を削除する。
  - これにより、`next_note_ids` の配列コピーおよび `sort_order` / `pinned_sort_order` の型判定（`typeof ... === 'number'`）が `workspaceData.ts` 側と一致する。

## 完了条件

- `remoteMigration.ts` から `blobToBase64` と `toExportedNotesList` のローカル定義が削除され、`../domain` の関数のみを使用していること。
- `npm test` および `npm run build` がパスすること。
- `src/byos/` のデータ変換経路を変更するため、対象範囲の `--project=blink` E2E（例: `e2e/byos-mock.spec.ts`）がパスすること。
