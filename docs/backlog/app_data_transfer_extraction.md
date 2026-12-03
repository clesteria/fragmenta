# App.tsx からのデータエクスポート／インポート処理の分離

## 概要

`src/App.tsx` に直書きされている JSON／ZIP エクスポートおよびインポート復元処理を、React 非依存のストレージ処理とカスタムフックへ分離し、見通し改善と単体テスト容易性を高める。

## 現状と課題

- `src/App.tsx` 内に `triggerDownload`、`getDateStamp`、`handleExportWorkspaceJson`、`handleExportRepositoryZip`、`handleSelectImportFile`、`handleConfirmImport`、`handleImportData` が約 225 行にわたって実装されている。
- ローカルインポート時の `localStorage` 更新や `LocalNoteRepository.restoreSnapshot` の呼び出しが UI コンポーネント層に直接記述されており、単体テストで検証しづらい。
- バックアップ操作はユーザーによる明示操作時のみ走る低頻度処理であり、`App.tsx` 内に同居させる必要性が低い。

## 対応方針

- **純粋ロジック層の切り出し（`src/repositories/` 等）**:
  - ワークスペース単位の JSON/ZIP データ収集およびローカルインポート復元（`localStorage` 更新・スナップショット復元）を React 非依存の関数として切り出し、単体テスト（`*.test.ts`）を追加する。
- **カスタムフックの切り出し（例: `src/hooks/useDataTransfer.ts`）**:
  - `pendingImport` / `isImporting` / `importError` の状態管理とダウンロード起動・確認ハンドラをフックへ移す。
  - ローカルインポート時の `wasByos` 判定による二重再読込抑止（`switchToLocalMode` 実行時は `reloadWorkspaces` / `reload` を重複実行しない）を維持する。
