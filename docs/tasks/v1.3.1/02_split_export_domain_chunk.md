# Task 02: エクスポート専用ドメイン処理のチャンク分離と Vite 混在警告の解消

## 目的

`src/domain/export.ts` が `src/domain/index.ts` 等から静的 import されているために `src/stores/dataTransferStore.ts` の動的 `import('../domain/export')` が別チャンクへ分離されず、`index.js` に取り込まれて Vite ビルド警告が出ている状態を解消する。

## 要件・仕様

- **ワークスペースデータ変換層とエクスポート専用層の分離**
  - `src/domain/export.ts` から、初期表示・BYOS 同期・インポートで共通利用される処理（`parseWorkspaceDataJson`、`serializeWorkspaceData`、`hydrateExportedNotes`、`toExportedNotes`、`toWorkspaceRemoteMeta`、`parseExportedNotesJson`、関連型定義）を別モジュール（例: `src/domain/workspaceData.ts`）へ切り出す。
  - エクスポート専用処理（`buildWorkspaceJsonExport`、`buildWorkspaceJsonGzExport`、`compressTextToGzipBlob` 等）のみを `src/domain/export.ts` に残し、遅延読み込み専用モジュールとして維持する。
- **静的 import 経路の整理**
  - `src/domain/index.ts` からエクスポート専用関数（`buildWorkspaceJsonExport`、`buildWorkspaceJsonGzExport`、`compressTextToGzipBlob` 等）の再エクスポートを外し、バレル経由で静的バンドルに引き込まれないようにする。
  - `src/domain/importData.ts`、`src/types/workspace.ts`（`ExportedNote` 等の型参照）、および関連テスト等の参照先を新モジュール（`src/domain/workspaceData.ts` または `src/domain/index.ts`）へ切り替え、`src/stores/dataTransferStore.ts` からの動的 `import('../domain/export')` のみが `src/domain/export.ts` を参照する状態にする。

## 完了条件

- `npm run build` 実行時に `src/domain/export.ts` に関する `dynamic import will not move module into another chunk` 警告が出ないこと。
- エクスポート専用コードが `index-*.js` から分離され、独立したチャンクとして出力されること。
- 既存のドメイン単体テスト・エクスポート／インポート関連テストおよび新規・更新テストが通り、`npm test`・`npm run lint`・`npm run build` がパスすること。
