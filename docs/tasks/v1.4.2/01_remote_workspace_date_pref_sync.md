# Task 01: リモートワークスペースの表示設定変更が反映・維持されない不具合の修正

## 目的

リモートワークスペース（BYOS）で `Show card creation date` を `Hide` 等へ変更して保存しても、`.env` の `VITE_SHOW_NOTE_DATE=true` にフォールバックして日付が消えない・巻き戻る不具合を修正する。

## 要件・仕様

- **スナップショット・未同期状態の整合（[workspacesStore.ts](../../../src/stores/workspacesStore.ts)）**
  - `updateWorkspace` で `target.remoteMetaSynced` を引き継ぐ。
  - リモートワークスペースのメタ情報（`name` / `icon` / `showNoteDate` / `noteDateFormat` / `focusNoteDateFormat` / `readOnlySortBy`）に変更がある場合は、既存スナップショットの `workspace` を更新し、`hasPendingChanges: true`・`baseRevision: existing.baseRevision ?? existing.revision` を保存する。
- **古いリモートメタ情報による上書き防止（[byosNoteRepository.ts](../../../src/repositories/byosNoteRepository.ts)）**
  - `pullFromRemote()`（`notModified` / 同一リビジョン分岐および更新分岐）で、ローカルスナップショットに `hasPendingChanges: true` がある場合は古い `pulled.workspace` で `onRemoteWorkspaceMeta` を上書きしない。
- **UI 側の未同期状態反映と自動同期連動（[notesStore.ts](../../../src/stores/notesStore.ts), [App.tsx](../../../src/App.tsx)）**
  - メタ情報変更でスナップショットに `hasPendingChanges: true` が立った際、`notesStore` の `hasPendingChanges` シグナルも即座に `true` へ同期する。
  - これにより、タグ・デッキ・ノート変更と同じ既存メカニズム（`byosSyncStore`）に乗り、S3 書き込み可能かつ `autoSync` ON なら自動 push、OFF や GitLab なら `PendingSyncToast`／同期ボタンからの手動 push になる。
  - 対象は認証済みリモートワークスペースの編集時のみ（リードオンリーでは編集不可のため対象外）。
- **セレクト初期表示ズレ防止（[WorkspaceEditModal.tsx](../../../src/components/modal/WorkspaceEditModal.tsx)）**
  - `dateMode` / `readOnlySortBy` の `<select>` 内の各 `<option>` に `selected={...}` を明示し、SolidJS での初期選択ズレを防止する。
- **単体テスト整備**
  - `src/stores/workspacesStore.test.ts` と `src/repositories/byosNoteRepository.test.ts` に回帰テストを追加する。

## 完了条件

- リモートワークスペース（`VITE_SHOW_NOTE_DATE=true` ビルド）で `Show card creation date` を `Hide` にして保存すると、日付が即座に消え、`PendingSyncToast` が表示され、同期およびリロード後も維持されること。
- `npm test` および `npm run build` がパスすること。
