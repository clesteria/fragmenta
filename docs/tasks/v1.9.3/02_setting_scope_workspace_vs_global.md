# Task 02: 設定項目のスコープ（アプリ全体 / ワークスペース単位）の見直し

## 目的

永続化される各設定項目（`fragmenta_s3_auto_sync_v1` を含む表示・同期系設定）について、アプリ全体設定・ワークスペース単位設定・端末ローカル設定のいずれが適切かを確定し、データ構造を統一する。次タスク（[03_tauri_xdg_config_and_dotfiles.md](./03_tauri_xdg_config_and_dotfiles.md)）で `settings.json` / `state.json` を分離・整形する前の前提を固める。

## 要件・仕様

- **現状の棚卸し**
  - ワークスペース単位（`resolveSortScopeKey` = `local_<id>` / `byos_<syncFilePath>`）:
    - `fragmenta_sort_prefs_*`（`src/hooks/useViewPreferences.ts`）
  - アプリ全体:
    - `fragmenta_s3_auto_sync_v1`（`src/hooks/useViewPreferences.ts`）
    - `fragmenta_bundle_chains_v1`（`src/hooks/useViewPreferences.ts`）
    - `fragmenta_layout_v1`（`src/hooks/useViewPreferences.ts`）
    - `fragmenta_theme_v1` / `fragmenta_accent_v1`（`src/hooks/useTheme.ts`・`public/theme-init.js`）
    - `fragmenta_locale_v1`（`src/domain/i18n.ts`）
  - 対象外（別責務のため本タスクのスコープ変更対象に含めない）:
    - データ・構造キー（`fragmenta_workspaces_v1`, `fragmenta_active_workspace_v1`, `fragmenta_byos_config_v1`）
    - 機密キー（`fragmenta_byos_s3_credentials_v1`, `fragmenta_byos_oauth_tokens_v1`, `fragmenta_byos_oauth_token_v1`）
    - セッション一時・IndexedDB（`fragmenta_byos_pkce_pending_v1`, `fragmenta_pending_remote_connect_v1`, `fragmenta_snapshots_v1`, `fragmenta_images_v1`）
    - `WorkspaceMeta` 内に既に格納されているワークスペース固有属性（作成日表示設定・日付フォーマット・read-only 既定ソート）
- **確定したスコープ**
  - **ワークスペース単位**:
    - `fragmenta_sort_prefs_*`（継続）
    - `fragmenta_s3_auto_sync_v1`（移行）: `Auto sync` トグルは右上メニュー（`src/components/layout/TopActionBar.tsx`）からリモート設定モーダル（`src/components/modal/WorkspaceRemoteModal.tsx` / `ByosConfigFields.tsx`）へ移動し、`edit` / `connect` 両モードで `mode === 'remote' && provider === 's3'` のときに表示（既定 ON）する。モーダル内の他項目と同じく **Save 時反映** とし、`edit` モードで非アクティブなワークスペースを保存した場合も対象ワークスペースの `autoSync` へ書き込み、アクティブワークスペース保存時はストア状態にも即時反映する。`connect` モードでは `PendingRemoteConnectDraft` / `onConnectRemoteById` 経由で `autoSync` を引き継ぎ、接続完了後に作成された `workspaceId` の設定へ保存する。また、`edit` モードで `autoSync` のみを変更した場合は `isDirty` 扱いとして保存可能にしつつ、`S3NoticeConfirmDialog` は再表示しない（接続先・認証情報の変更時および `connect` 時のみ表示）。
    - `fragmenta_bundle_chains_v1`（移行）
    - `fragmenta_layout_v1`（移行）
    - `fragmenta_accent_v1`（移行）: `icon` と同じくワークスペースの識別属性であるため、`WorkspaceMeta.accent` / `WorkspaceRemoteMeta.accent` へ一本化し、BYOS リモート同期（`notes.json`）およびエクスポート（`toWorkspaceRemoteMeta` 経由）の対象とする。一覧（`WorkspaceModal.tsx` / `SidebarWorkspaceSection.tsx`）のアイコンにも各ワークスペースの `ws.accent` を直接反映する。`src/index.css` の `[data-accent='...']` セレクタを `:root` 限定から外し、子孫要素で親（`:root`）のアクセント（`amber` の `--th-on-accent` を含む）を上書きできるよう `[data-accent='red']` 既定値および各アクセントの `--th-on-accent`（ライト時・ダーク時 `[data-theme='dark'] [data-accent='...']`）も明示定義する。`AccentColor` 型は純粋 TS 層（`src/domain/`）からの逆依存を避けるため `src/types/workspace.ts` へ配置する。FOUC 防止のためアクティブ WS の値を `localStorage` の `fragmenta_accent_v1` へ書き込み専用ミラーとして同期し（アプリ本体からは読み取らない）、`public/theme-init.js` は変更しない。
  - **アプリ全体**:
    - `fragmenta_theme_v1`（継続）
    - `fragmenta_locale_v1`（継続）
- **マイグレーション方針（確定）**
  - 旧全体キーからのフォールバック引き継ぎコードは残さず、未設定のワークスペースは既定値から開始する（案B）。
- **ワークスペース単位設定のキー構造**
  - 既存の `fragmenta_sort_prefs_<scopeKey>_v1` 形式を廃止・統合し、ワークスペース ID ベースの 1 つの JSON オブジェクト（`fragmenta_workspace_prefs_<workspaceId>_v1`）に `sortBy`・`bundleChains`・`layoutMode`・`autoSync` を集約する（`accent` は `WorkspaceMeta.accent` へ一本化するため `fragmenta_workspace_prefs_<workspaceId>_v1` には含めない）。
  - 従来の `local_<id>` / `byos_<syncFilePath>` ではなく `workspaceId` ベースとすることで、ローカル ↔ リモート切替時（`updateWorkspaceByosConfig`）に設定が失われるのを防ぎ、Task 03 の `settings.json`（`workspaces[]`）/ `state.json` との 1 対 1 対応を保つ。
- **スコープ変更時の共通方針**
  - ワークスペース単位のスコープキー解決関数（現行 `resolveSortScopeKey`）は、`workspaceId` を受ける複数設定共用の名称・責務へ整理する。
  - ワークスペース単位へ移行する設定は、`src/stores/viewPreferencesStore.ts`（および `themeStore.ts` との連動）でアクティブワークスペース切替時に `createEffect` でリアクティブに再読み込み・反映されること。
  - ワークスペース削除時（`deleteWorkspace`）のクリーンアップおよびワークスペース ID 変更時（`updateWorkspace`、`src/stores/workspacesStore.ts`）の旧 ID キーから新 ID キーへの移行処理を必ず対応させる。
  - Web 版（`localStorage`）と Tauri 版（`kvStore`）でキー構造・読み書き契約を一致させる。
- **テスト**
  - 変更対象のフック・ストア（`src/hooks/useViewPreferences.test.ts`・`src/stores/workspacesStore.test.ts`・`src/stores/viewPreferencesStore.test.ts`・`src/stores/themeStore.test.ts`・`src/stores/localeStore.test.ts` 等）に、スコープ分離・ワークスペース切替・ID 変更時移行／削除時クリーンアップおよび各操作分岐の単体テストを追加する。
  - 右上メニューの `Auto sync: On` を操作している既存 E2E テスト（`e2e/byos-mock.spec.ts`、`e2e/byos-recovery-and-images.spec.ts`）をリモート設定モーダル経由の操作へ更新しパスすることを確認する。
  - 追加検証 E2E として、`connect` モード時の `autoSync` 引き継ぎ、`edit` モードで `autoSync` のみ変更時の `S3NoticeConfirmDialog` 非表示、ワークスペースごとの `bundleChains` / `layoutMode` / `accent` 分離（WS 切替で各設定が切り替わること）をカバーする。
- **追加対応（監査反映）**
  - **アクティブなリモート WS の `accent` 変更時の未同期反映**: `src/stores/workspacesStore.ts` の `updateWorkspaceAccent` の戻り値を更新後の `WorkspaceMeta | null`（変更なし時は `null`）へ変更し、`src/App.tsx` の `setAccentColor` を `async` 化して `prev`・`updated`・`updated.id === activeWorkspaceId()`・`isAuthenticated()`・`shouldMarkWorkspaceRemoteMetaPending(prev, updated)` を判定したうえで `markPendingChanges()` を呼ぶ。
  - **未使用関数の削除**: `src/hooks/useTheme.ts` の未参照関数 `readStoredAccentColor` と未使用になる `kvStore` import、および `src/hooks/useTheme.test.ts` の対応テストを削除する。

## 完了条件

- 対象設定項目が確定したスコープ通りに保存・復元・切替・削除時クリーンアップされること。
- `npm run format:check`、`npm run lint`（または `npx eslint <変更対象>`）、`npm test`、および `npm run build` がパスすること。
- ストア層・フック層の永続化・状態遷移を変更するため、`npm run build` 後に影響範囲の `--project=blink` E2E がパスすること。
