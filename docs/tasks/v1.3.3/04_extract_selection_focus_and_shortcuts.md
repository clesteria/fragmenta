# Task 04: 選択状態・論理フォーカス・ショートカット・一括操作の分離

## 目的

`src/App.tsx` に残るカード選択・タグ管理選択・論理フォーカス（グリッドカーソル）・グローバルショートカット配線・一括操作ハンドラ・トースト表示制御を `src/hooks/` または `src/stores/` へ分離し、`App.tsx` をストア生成とレイアウト／モーダル配線のみに留める構成を完了する。

## 要件・仕様

- **切り出し対象（`src/App.tsx` → `src/hooks/` / `src/stores/`）**
  - カード選択・タグ管理選択状態（`selectedNoteIds`, `isManagingTags`, `selectedManageTagNames`）、派生状態（`singleSelectedNote`, `selectedNoteIdSet`, `areAllSelectedPinned`, `areAllSelectedTagsPinned`, `selectedNotesTags`, `bulkSnapshot`）、およびワークスペース切替・ReadOnly 化・非表示カード追従のクリア処理と一括操作ハンドラ（`handleToggleNoteSelection`, `handleClearSelection`, `handleBulkDeleteSelected`, `handleBulkPinTags`, `handleBulkDeleteTags`, `handleRenameTag`, `handleCopyNoteContent`）を分離する。
  - JSX 内にインライン記述されている選択・タグ管理・カードクリック用ハンドラ（`Sidebar` の `onToggleManageTags` / `onToggleManageTagName`、`MasonryGrid` の `onNoteClick`、`TagManageBar` の `onToggleSelectAll`）も選択・タグ管理フック側へ統合する。
  - 論理フォーカス・グリッドカーソル制御（`logicalFocus`, `isGridCursorVisible`, `activeCursorNote`, `cursorEditFabNote`, `editableTargetNote`, `handleLogicalFocusAction`）および `useGlobalShortcuts` への配線ロジックを分離する。
  - 残余派生値の帰属整理：`visibleNoteIds`（選択・論理フォーカス・全選択が共通参照）および `hasBreadcrumbFilters`（`useGlobalShortcuts` の `canClearFilters` 専用）は本タスクのフック側へ寄せる（`visibleNoteIds` は 1 箇所の `createMemo` で共有し重複計算しない）。一方、`masonryListKey` と `linkedNoteIds` は `MasonryGrid` 描画 props 専用の薄い派生メモであるため、`App.tsx` に残して他フックへ混在させない。
  - トースト・モバイル FAB 表示状態（`activeUndo`, `showUndoToast`, `isS3AutoSyncActive`, `showPendingSyncToast`, `mobileFabPositionClass`, `currentUndoLabel`）等の UI フィードバック派生を整理・分離し、`App.tsx` 本体を配線中心の薄いコンポーネントへ整理する。
- **悪化リスクが顕在化しない方針（SolidJS パフォーマンス維持）**
  - フック／ストアの戻り値を大きな `createMemo` オブジェクトで束ねず、個別のアクセサ／関数で返す。
  - `activeWorkspaceId` 監視の `on(..., { defer: true })` や、選択・カーソル用の `Set` / 配列導出における不要な再計算・Proxy 過剰トラッキングを増やさない。
  - `App.tsx` 上の `<For>` や `MasonryGrid` に渡すプリミティブ ID 配列・`masonryListKey` 等の参照安定性と細粒度更新を壊さない。
  - 仕様や UI 挙動を変更しない純粋なリファクタリングに徹する。
- **テストとベンチマーク検証**
  - 分離したフック／ストアに対し、`createRoot` + `dispose` を用いた単体テストを追加する。
  - 実装後に `npm run bench:unit` および `npm run bench:e2e` を取得し、直近（Task 03）および Task 01 の基準値と比較して有意な性能悪化がないことを確認する。

## 完了条件

- 選択状態・論理フォーカス・ショートカット配線・一括操作・トースト表示制御が `src/App.tsx` から分離され、`App.tsx` がストアとコンポーネント間の配線に専念する構成になっていること。
- 分離したモジュールに対する単体テストが追加され、`npm test`、`npm run lint`、`npm run build`、および E2E テスト全件（`npm run test:e2e`）がパスすること。
- `npm run bench:unit` および `npm run bench:e2e` を実行し、直近および Task 01 の結果と比較して悪化がないことを確認していること。
