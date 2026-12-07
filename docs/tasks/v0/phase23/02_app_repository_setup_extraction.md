# Task 02: App.tsx からのリポジトリ生成・保護画像 ID 収集の分離

## 目的

[src/App.tsx](../../../../src/App.tsx) 内に記述されている保護画像 ID 収集（`getProtectedImageIds`）とリポジトリ生成ロジックを React 非依存の純粋関数およびカスタムフックへ分離し、ストレージ横断ロジックの単体テストを可能にする。

## 要件・仕様

- **純粋関数の切り出し（`src/repositories/` または `src/byos/` 配下）**
  - `getProtectedImageIds`（ローカル全ワークスペースの `localStorage` 走査および `IndexedDbSnapshotStore` 走査）を React state に依存しない純粋関数として切り出す。
  - 切り出した関数に対する単体テスト（`*.test.ts`）を整備する。
- **カスタムフック化（`src/hooks/useNoteRepository.ts`）**
  - `byosConfig`、`activeWorkspace`、`snapshotStore`、`imageStore`、`getValidToken` を受け取り、`ByosNoteRepository` / `LocalNoteRepository` をメモ化して返すフックを切り出す。
  - 低頻度の構成変更時のみ再計算される現在の依存関係とレスポンス特性を維持する。

## 完了条件

- `App.tsx` から `getProtectedImageIds` とリポジトリ生成ロジックが分離されていること。
- `getProtectedImageIds` 相当の単体テストが追加され、`npm test`、`npm run lint`、および `npm run build` がパスすること。
