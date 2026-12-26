# `remoteMigration.ts` の重複ヘルパー関数を共通 `domain` 関数へ統合

- **想定区分（目安）**: PATCH

## 概要

[remoteMigration.ts](../../src/byos/remoteMigration.ts) に残っているローカルヘルパー `blobToBase64` および `toExportedNotesList` を、既存の `src/domain/` 共通関数へ統合して重複を解消する。

## 現状と課題

- `remoteMigration.ts` 内の `blobToBase64` は [image.ts](../../src/domain/image.ts) の `blobToBase64` と実装が重複している。
- `remoteMigration.ts` 内の `toExportedNotesList` は [workspaceData.ts](../../src/domain/workspaceData.ts) の `toExportedNotes` と重複している。
- `toExportedNotesList` は `next_note_ids` の配列コピーをしておらず、`sort_order` / `pinned_sort_order` の判定条件（`!== undefined` vs `typeof ... === 'number'`）も `toExportedNotes` と微妙にずれている。

## 対応方針

- `blobToBase64` を `src/domain/index.ts` から再エクスポート（または `../domain` から import）し、`remoteMigration.ts` 側の重複定義を削除する。
- `toExportedNotesList` を削除し、`src/domain/workspaceData.ts` の `toExportedNotes` を利用する。
- 既存の `npm test` および `remoteMigration.test.ts` が通過することを確認する。
