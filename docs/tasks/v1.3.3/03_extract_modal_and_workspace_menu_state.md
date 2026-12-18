# Task 03: モーダル状態・ワークスペース確認フローの分離

## 目的

`src/App.tsx` に散在している各種モーダル・ドロワーの開閉状態、オーバーレイ統合判定、モーダル終了後のメイン領域フォーカス復帰、およびワークスペース操作確認／マイグレーション確認ハンドラを `src/hooks/` または `src/stores/` へ分離する。

## 要件・仕様

- **切り出し対象（`src/App.tsx` → `src/hooks/` / `src/stores/`）**
  - モーダル・ドロワー状態管理（`modalState`, `isPublicAuthOpen`, `isAboutModalOpen`, `isDisclaimerModalOpen`, `deckModalState`, `sortModalGroup`, `lightboxImageId`, `isWorkspaceModalOpen`, `workspaceModalInitialEditId`, `isConfirmingDiscard`, `isShortcutHelpOpen`, `isSidebarCollapsed`, `isMobileSidebarOpen`）および派生状態（`activeNote`, `activeFocusNote`, `isModalOpen`, `isFocusModalOpen`, `isAnyModalOpen`, `isOverlayOpen`, `sortModalNotes`）を分離する。
  - モーダル／オーバーレイ終了後の `mainScrollContainerEl` へのフォーカス復帰 `createEffect`（`wasOverlayOpen`, `hasInitializedMainFocus`）を分離する。`mainScrollContainerEl` は JSX の `ref` で後から代入されるため、`() => mainScrollContainerEl` の getter 引数で受け取る。
  - ワークスペースメニュー確認・マイグレーション確認・ソート保存・設定モーダル起動ハンドラ（`pendingWorkspaceMenuAction`, `handleDiscardAndContinueWorkspaceMenu`, `handleSyncAndContinueWorkspaceMenu`, `handleMigrationUploadLocal`, `handleMigrationUseRemote`, `handleSaveSortOrder`, `handleConfirmDiscardPendingChanges`, `handleOpenStorageOrAuthSettings` 等）を分離する。
  - **初期化順序の制約（TDZ 回避）**: `createByosAuthStore`（`onRequireSettings`, `onSessionChanged`）および `createDataTransferStore`（`onImportCompleted`）がモーダル開閉 setter を参照するため、モーダル状態フックを `createByosAuthStore` より前に初期化するか、コールバック経由で安全に配線する。
- **悪化リスクが顕在化しない方針（SolidJS パフォーマンス維持）**
  - 戻り値を 1 つの大きな `createMemo` オブジェクトでまとめず、個別のアクセサ／ハンドラ関数として公開し、無関係なモーダル状態変化による不要な再評価を防ぐ。
  - 既存の `untrack(isOverlayOpen)` や `EMPTY_NOTES` 参照安定性、`createEffect` の実行条件を維持する。
  - 仕様や UI 挙動を変更しない純粋なリファクタリングに徹する。
- **テストとベンチマーク検証**
  - 分離したフック／ストアに対し、`createRoot` + `dispose` を用いた単体テストを追加する。
  - 実装後に `npm run bench:unit` および `npm run bench:e2e` を取得し、直近（Task 02）および Task 01 の基準値と比較して有意な性能悪化がないことを確認する。

## 完了条件

- モーダル状態・フォーカス復帰・ワークスペース確認フローが `src/App.tsx` から分離され、単体テストがパスすること。
- `npm test`、`npm run lint`、`npm run build`、および関連 E2E テストがパスすること。
- `npm run bench:unit` および `npm run bench:e2e` を実行し、直近および Task 01 の結果と比較して悪化がないことを確認していること。
