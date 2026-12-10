# Task 06: 検索・絞り込み解除の Escape 統一と Undo トースト復元

## 目的

検索・絞り込みの全解除ショートカットを `x` から `Escape`（他のキャンセル対象がない最後の発火）へ統一し、操作の一体感を高めるとともに、誤操作で全解除した場合も `UndoToast`（および `u` キー）から即座に復元できるようにする。

## 要件・仕様

- **`x` ショートカットの廃止と `Escape` への統一**
  - [useGlobalShortcuts.ts](../../../src/hooks/useGlobalShortcuts.ts) から `x` キーによる全解除を廃止する。
  - 一覧画面で `Escape` を押下した際、モーダル／メニュー／検索バー閉じ・タグ整理モード解除・選択解除・付箋カーソル非表示のいずれも該当しない最後の段階として、検索クエリおよび絞り込み条件（[filtersStore.ts](../../../src/stores/filtersStore.ts)）をすべて解除する。
  - [ShortcutHelpModal.tsx](../../../src/components/modal/ShortcutHelpModal.tsx) および [sampleData.ts](../../../src/repositories/sampleData.ts) のショートカット案内を同期する。
- **絞り込み解除の Undo トースト復元**
  - [filtersStore.ts](../../../src/stores/filtersStore.ts) に全解除直前の条件スナップショットを一時保持（一定時間後に自動消滅）し復元できる `undoClearFilters` / `dismissFilterUndo` を追加する。
  - [App.tsx](../../../src/App.tsx) の下部 `UndoToast` および `u` キーの Undo 対象を、削除 Undo 優先で絞り込み解除 Undo（閲覧専用モード含む）にも対応させる。

## 完了条件

- 一覧画面で他にキャンセル対象がない状態で `Escape` を押すと、検索・絞り込み条件がすべて解除され、直後に `UndoToast` または `u` キーで元の条件へ復元できること。
- 関連する単体テスト（`filtersStore.test.ts`、`useGlobalShortcuts.test.ts`）が追従・追加され、`npm test`、`npm run lint`、および `npm run build` がパスすること。
