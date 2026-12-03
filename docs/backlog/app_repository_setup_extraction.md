# App.tsx からのリポジトリ生成・保護画像 ID 収集の分離

## 概要

`src/App.tsx` 内で実装されている保護画像 ID 収集（`getProtectedImageIds`）とリポジトリ生成ロジックを、React 非依存のヘルパーおよびカスタムフックへ分離する。

## 現状と課題

- `src/App.tsx` 内に `getProtectedImageIds`（ローカル全ワークスペースの `localStorage` 走査および `IndexedDbSnapshotStore` 走査）と `ByosNoteRepository` / `LocalNoteRepository` の切り替え生成が約 90 行にわたって記述されている。
- `getProtectedImageIds` は React state に依存しないストレージ横断ロジックであるにもかかわらず、`App.tsx` 内に閉じているため単体テストがない。

## 対応方針

- **純粋関数の切り出し（`src/repositories/` または `src/byos/`）**:
  - `getProtectedImageIds` 相当の処理を React 非依存の純粋関数として切り出し、単体テストを整備する。
- **カスタムフック化（例: `src/hooks/useNoteRepository.ts`）**:
  - `byosConfig`・`activeWorkspace`・`snapshotStore`・`imageStore`・`getValidToken` を受け取り、`repository` をメモ化して返すフックを切り出す。
  - 低頻度の構成変更時のみ再計算される現在の依存関係とレスポンス特性を維持する。
