# Task 05: App.tsx からのデータエクスポート／インポート処理の分離

## 目的

[src/App.tsx](../../../../src/App.tsx) に直書きされている JSON／ZIP エクスポートおよびインポート復元処理を、React 非依存のストレージ処理とカスタムフックへ分離し、見通し改善と単体テスト容易性を高める。

## 要件・仕様

- **純粋ロジック層の切り出し（`src/repositories/` 配下）**
  - ワークスペース単位の JSON / ZIP データ収集およびローカルインポート復元（`localStorage` 更新・`LocalNoteRepository.restoreSnapshot` 呼び出し）を React 非依存の関数として切り出す。
  - 切り出した復元／収集ロジックの単体テスト（`*.test.ts`）を追加する。
- **カスタムフック化（`src/hooks/useDataTransfer.ts`）**
  - `triggerDownload`、`getDateStamp`、`handleExportWorkspaceJson`、`handleExportRepositoryZip`、`handleSelectImportFile`、`handleConfirmImport`、`handleImportData` および `pendingImport` / `isImporting` / `importError` の状態管理をフックへ移す。
  - ローカルインポート時の `wasByos` 判定による二重再読込抑止（`switchToLocalMode` 実行時は `reloadWorkspaces` / `reload` を重複実行しない）を維持する。

## 完了条件

- `App.tsx` からエクスポート／インポート処理が分離され、JSON/ZIP エクスポートおよびローカル／リモートインポートが従来どおり動作すること。
- 純粋ロジック層の単体テストが追加され、`npm test`、`npm run lint`、および `npm run build` がパスすること。
