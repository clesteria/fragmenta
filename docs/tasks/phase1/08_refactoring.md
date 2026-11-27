# Task 08: Phase 1 締めくくりリファクタリング（重複排除・責務分割）

## 目的

Phase 1 の連続した機能追加により生じたコードの重複・未使用コード・巨大ファイルを整理し、既存の挙動やデータ構造を変えることなく保守性と見通しを改善した状態で Phase 2 へ移行する。

## 要件・仕様

- **未使用コード・重複ロジックの整理**
  - `RemoteStorageProvider.push` および `GitLabStorageProvider.push` など、`commitBatch` 化により未使用となったメソッドを削除する（テストモック含む）。
  - `LocalNoteRepository` と `ByosNoteRepository` に重複している `deduplicateIds` 等を `src/domain/` 側の共通ユーティリティへ統合する。
  - `ByosNoteRepository` 内で重複している `SnapshotStore` のロード・`baseRevision` 算出・保存の定型処理を内部ヘルパーへ集約する。
  - `useNotes.ts` 内の `commitCreateNote` / `commitCreateLinkedNote` / `commitUpdateNote` / `commitDeleteNote` で重複しているリポジトリ分岐と再読込処理を共通化する。
- **共通 UI コンポーネントの切り出し**
  - `Sidebar.tsx`（タグ削除確認）と `BulkActionBar.tsx`（付箋一括削除確認）で重複している確認ダイアログを共通の `ConfirmDialog` コンポーネントへ切り出す。
- **巨大コンポーネントの責務分割**
  - `NoteDetailModal.tsx` から「画像添付エリア」「連結付箋エリア」「2ホップ関連付箋エリア」などを独立したサブコンポーネントへ分割する。
  - `Sidebar.tsx` から「ワークスペース選択領域」「タグ一覧・整理モード領域」などをサブコンポーネントへ分割する。

## エッジケース・制約

- 外部から見た仕様・UI の見た目と操作性・JSON スキーマ・`localStorage` / IndexedDB のキー構造は一切変更しない。
- プロバイダ抽象化や同期モデルの変更など、仕様変更を伴う設計変更は Phase 2 のスコープとし、本タスクでは扱わない。
- モジュール分割時に循環依存を作らないこと。

## 完了条件

- 既存の全単体テスト（`npm test`）および型チェック・本番ビルド（`npm run build`）がエラーなく通過すること。
- 各機能の挙動がリファクタリング前と同等であること。
