# Task 01: `workspacesStore.ts` の責務分割（挙動変更なし）

## 目的

902 行に達している `src/stores/workspacesStore.ts` から、SolidJS のリアクティブ状態に依存しない純粋ヘルパー・永続化・メタ比較・リモート同期判定ロジックを分離し、1 ファイルあたりの認知負荷を下げる。後続の Task 03（`workspace_meta_reload_loop` 修正）を狭い範囲・安全な前提で実施できる状態に整える。

## 不変条件

- 既存の公開 API（`createWorkspacesStore`、`CreateWorkspacesStoreOptions`、`WorkspacesStore`、`hasWorkspaceRemoteMetaChanged`、`shouldMarkWorkspaceRemoteMetaPending`、`collectPendingWorkspaceIds`）および `src/stores/index.ts` の再エクスポート契約を維持する。分割先モジュールは `src/stores/index.ts` へ追加せず、既存の公開 API のみを `src/stores/workspacesStore.ts` から再エクスポートする。
- ストレージ読み書きキー（`fragmenta_workspaces_v1`、`fragmenta_active_workspace_v1`）、破損時フォールバック、書き込み失敗時のメモリ保持モード（`storageWriteDisabled`）の挙動を一切変更しない。
- 分割先モジュールは `solid-js` および UI コンポーネントへ依存しない純粋な TypeScript モジュールとする。

## 非対象・決定済みトレードオフ

- `activeByosConfig` の等価判定追加や `applyRemoteWorkspaceMeta` の挙動修正は本タスクに含めない（Task 03 で実施）。
- `CardChainFocusModal.tsx`・`TopActionBar.tsx`・`notesStore.ts` の分割は本タスクに含めない（[split_large_core_modules.md](../../backlog/split_large_core_modules.md) で管理）。
- 既存テスト（`src/stores/workspacesStore.test.ts`）は変更しない。

## 要件・仕様

- **1. 責務単位の分割（一方向依存）**
  - リポジトリの分割・命名基準（`src/storage/kvStore.ts` → `settingsSchema.ts` / `settingsMerge.ts` と同様に、`*Helpers` のような汎用名を使わず責務を直接表す名詞句で命名する）に合わせ、循環依存のない一方向依存で以下の 2 モジュールへ分離する。
  - **`src/stores/workspacesStorage.ts`（新規・永続化・初期一覧解決）**
    - 定数（`LOCAL_WORKSPACES_KEY`、`LOCAL_ACTIVE_WORKSPACE_KEY`）
    - エラーメッセージ生成（`createWorkspaceStorageErrorMessage`）
    - フォールバック生成・一覧解決・永続化（`createFallbackWorkspace`、`readLocalWorkspaces`、`writeLocalWorkspaces`、`ensurePublicWorkspaceInList`、`findPublicWorkspace`、`readActiveWorkspaceId`、`writeActiveWorkspaceId`）
  - **`src/stores/workspacesMeta.ts`（新規・メタ構築・検証・リモート同期判定）**
    - リモートメタ差分・未同期判定（`hasWorkspaceRemoteMetaChanged`、`shouldMarkWorkspaceRemoteMetaPending`、`collectPendingWorkspaceIds`）
    - BYOS 設定正規化・キャッシュ（`normalizeAndCacheByosConfig`）
    - リモート認証判定・スナップショット未同期マーク補助（`updateWorkspace` / `updateWorkspaceAccent` で重複している処理）
    - `createWorkspace` / `updateWorkspace` の ID・名前バリデーションおよび `WorkspaceMeta` 構築補助
    - `applyRemoteWorkspaceMeta` の純粋なメタマージ・差分判定ロジック
  - **`src/stores/workspacesStore.ts`（既存・リアクティブ状態と配線）**
    - リアクティブ状態（`createSignal` / `createMemo` / `createEffect`）と CRUD・選択・リモートメタ反映アクションの配線に集中させる。
    - 既存の import パス互換性のため、公開 API（`hasWorkspaceRemoteMetaChanged`、`shouldMarkWorkspaceRemoteMetaPending`、`collectPendingWorkspaceIds`）を `workspacesStore.ts` から再エクスポートする。
- **2. 挙動変更禁止**
  - 分割前後で `workspacesStore.ts` の入出力・副作用順序・エラー文言を同一に保つ。
- **3. テスト**
  - 既存の `src/stores/workspacesStore.test.ts` は変更せず、ストア・ファサードの回帰検証としてすべてパスすることを確認する。
  - 新設する各モジュールに対応する単体テスト（`src/stores/workspacesStorage.test.ts` / `src/stores/workspacesMeta.test.ts`）を追加し、切り出した責務の契約・境界条件を直接アサートする。
    - `workspacesStorage.test.ts`: 破損 JSON 時のフォールバック、書き込み失敗時の `onWriteError` 発火と `skipWrite` 時の非書き込み、公開ワークスペースの先頭補完・解決、`activeWorkspaceId` の存在しない ID からのフォールバック
    - `workspacesMeta.test.ts`: `hasWorkspaceRemoteMetaChanged` / `shouldMarkWorkspaceRemoteMetaPending`（ローカル⇄リモート・別接続先での `false` 判定）/ `collectPendingWorkspaceIds`、`createWorkspace` と `updateWorkspace` の ID 重複エラー文言差、リモートメタマージ時の差分なし判定と不要フィールド削除

## 完了条件

- 上記「要件・仕様」の全責務が一方向依存（`workspacesStore.ts` → `workspacesStorage.ts` / `workspacesMeta.ts`）で分離され、`workspacesStore.ts` がリアクティブ状態とアクション配線に集中していること。
- 新設した各モジュールに対応する `*.test.ts`（`workspacesStorage.test.ts` / `workspacesMeta.test.ts`）が追加され、切り出した責務の契約・境界条件が直接アサートされていること。
- 完了報告時に、移動した責務・公開契約と実装箇所・検証手段の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- ストア層の変更を含むため、`npm run build` 後に対象範囲の E2E（`npx playwright test e2e/bulk-and-workspaces.spec.ts e2e/public-single-workspace.spec.ts e2e/byos-mock.spec.ts --project=blink`）がパスすること。
