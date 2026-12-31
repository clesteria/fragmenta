# Task 03: Workspace 追加・接続・リモート設定のモーダル分離と既存リモート接続の整理

## 目的

既存リモート Workspace 接続時にローカル入力値で既存メタデータを上書きし得る問題を構造的に解消するため、Workspace の「追加（ローカルのみ）」と「接続（既存リモートのみ）」を導線・モーダル単位で分離し、基本設定とリモート設定のモーダル構成も整理する。

> [!NOTE]
> Task 02（[02_workspace_auth_and_modal_state.md](./02_workspace_auth_and_modal_state.md)）と同じ領域（Workspace 管理モーダル・認証・リモート接続状態）を扱うため、合わせて整合を取って実装する。

## 要件・仕様

- **追加と接続の導線分離**
  - `WorkspaceModal` ヘッダで「追加（`Create workspace`）」と「接続（`Connect remote`）」のボタンを分ける。
  - 「追加」はローカル Workspace の新規作成のみ、「接続」は既存リモート Workspace への接続のみ（入力は `Storage` と必須の `Target Workspace ID` のみ）を扱う。
  - 接続モードの `Storage` セレクトは `GitLab` / `S3-compatible` のみに絞る（`ByosConfigSection` に `allowLocal?: boolean` 等を設け、接続モードの初期値は `mode: 'remote'`・`onLogout` 非表示とし、リモート設定モード側には `Local` を維持してリモートからローカルへ切り替える導線を確保する）。
  - 接続モードの `Target Workspace ID` は必須入力（`(optional)` 表記を除去し、未入力時は実行不可。既存の重複 ID チェックおよび ID バリデーションを維持する）。
  - ローカル Workspace からリモート Workspace への昇格は、作成後にリモート設定から変更する。
- **モーダル構成の 2 系統分離と UI ラベル**
  - 現行の `src/components/modal/WorkspaceEditModal.tsx`（725 行）を、基本モーダル（追加・Workspace 設定変更を共有）と、リモートモーダル（接続・昇格・BYOS/認証設定を共有）の 2 系統に分離する。
  - 基本モーダルとリモートモーダルはお互いに行き来できないようにし、モーダル階層を最大 2 層（一覧 → 基本 または 一覧 → リモート）に固定する。
  - UI ラベル（Sentence case）:
    - `WorkspaceModal` ヘッダボタン: `Create workspace` / `Connect remote`
    - 一覧行プルダウンメニュー項目: `Basic settings` / `Remote settings` / `Copy ID` / `Delete`
    - 基本モーダルタイトル: `Create workspace`（追加時） / `Workspace settings`（変更時）
    - リモートモーダルタイトル: `Connect remote workspace`（接続時） / `Remote settings`（昇格・変更時）
- **一覧行のアクション UI**
  - 一覧の各行にアイコンボタンを並べるのではなく、メニューボタンを設置し、そこからプルダウンメニューを表示して各操作（`Basic settings` / `Remote settings` / `Copy ID` / `Delete`）を呼び出す構成にする。
  - 既存の `src/components/ui/ContextMenu.tsx`（`Portal` + `clampMenuPosition` + `MenuItem`）や `useDismissableLayer` / `handleMenuArrowNavigation` の仕組みを活用し、一覧の `overflow-y-auto` スクロール領域でのクリッピングを回避しつつ、Esc キー処理が `WorkspaceModal` の `useModalEscape` と競合しないようにする。
  - 削除確認は既存のインライン確認（`Cancel` / `Confirm delete`）を維持し、モーダル階層「最大 2 層」を崩さない。
- **`directEditOnly` 経路の整理**
  - `directEditOnly` / `initialEditWorkspaceId` の呼び出し経路はいずれも**リモートモーダル**へ直接結びつけ、基本モーダルには不要な `directEditOnly` 経路を持たせない:
    1. `src/App.tsx` の `createByosAuthStore` 内 `onRequireSettings`（`handleLogin` で S3 または GitLab Client ID 未設定時、および Tauri 版未認証リモート時）
    2. `src/hooks/useWorkspaceOverlayFlows.ts` の `handleOpenStorageOrAuthSettings`（`StartupTimeoutModal` の `onOpenSettings` 経由）
    3. `src/App.tsx` の `TopActionBar` 向け `onOpenStorageSettings`（Tauri 版未認証リモート時。Task 02 と整合）
- **非アクティブ Workspace に対する認証解除の整合性**
  - 一覧から非アクティブな Workspace のリモートモーダルを開いて `Log out` / `Remove keys` を実行した場合でも、`activeWorkspaceId` ではなく対象 Workspace の設定・認証セッションが正しく解除されるようにする（`createByosAuthStore` の `handleLogout` に対象 `workspaceId` を受け取れるようにし、アクティブ Workspace への影響および同一トークンスコープ共有時のセッション整合を保つ）。
- **接続時のメタデータ優先・未存在時エラー中断・仮接続ドラフトの簡素化**
  - `src/byos/remoteConnect.ts` の `PendingRemoteConnectDraft` からローカル入力項目（`name`・`icon`・表示設定等）を除去して `{ targetId, byosConfig }` へ簡素化し、`getPendingRemoteConnectDraft` のバリデーションおよび `src/byos/remoteConnect.test.ts` を更新する。
  - `src/stores/byosAuthStore.ts` の `finalizeExistingRemoteConnect` において、接続成功時はリモート側の `workspace` メタデータ（名前・アイコン・表示／閲覧専用設定）を優先してローカル Workspace を作成し、未存在の場合のみデフォルト値を使う（名前が未存在の場合は入力した `Target Workspace ID` を仮名として使う。変更したい場合は接続後に編集する）。
  - リモートに対象 `Target Workspace ID` が存在しないケース（`missing`）はエラーで中断し、`pendingRemoteConnectMissing` / `createNewOnMissingRemoteConnect` の確認ダイアログおよび新規作成分岐フロー（`src/App.tsx`・`src/stores/byosAuthStore.ts`・`src/hooks/useWorkspaceOverlayFlows.ts` 等）を廃止する。`connectRemoteWorkspaceById` の戻り値は `'connected' | 'redirecting'` とし、モーダルからの同期実行時はローカライズ済みエラーを throw してリモートモーダル内の `formError` に表示、Web 版 OAuth リダイレクト後のコールバック時は `setAuthError` で通知表示する。
- **`S3NoticeConfirmDialog` の Tauri 向け文言調整**
  - `src/components/modal/ByosConfigFields.tsx` の `S3NoticeConfirmDialog` について、`import.meta.env.VITE_TAURI === 'true'` 分岐で以下を調整する:
    - 1 項目目（CORS 設定が必要）: Tauri ビルドでは Rust の `http_request` 経由で CORS 不要のため非表示にする。
    - 2 項目目（キーはブラウザ内に保持される）: Tauri ビルドではローカルのアプリデータ領域（`credentials.json`）に保存される実態に合わせた文言へ差し替える。
- **テスト・E2E 追従**
  - `src/stores/byosAuthStore.test.ts` に、既存リモート接続時にリモート側メタデータが採用される検証、メタデータ未存在時に `Target Workspace ID` が仮名になる検証、および `missing` 時にエラー中断される検証を追加・更新する。
  - 一覧行のメニュー化・モーダル分離に伴い、既存 E2E テスト（`e2e/byos-mock.spec.ts`、`e2e/tauri-s3.spec.ts`、`e2e/tauri-smoke.spec.ts`、`e2e/modals-and-shortcuts.spec.ts` 等）の操作手順・ロケータを更新する。
  - Tauri ビルド向け E2E（`e2e/tauri-s3.spec.ts`）では、`VITE_TAURI=true` ビルド上で以下を網羅する（Rust 側コード変更がない限り `cargo test` やネイティブバイナリビルドは対象外とする）:
    - 未認証リモート Workspace 時に `PublicAuthModal` を経由せず `Remote settings` モーダルへ直結すること（Task 02 の結合検証）。
    - `S3NoticeConfirmDialog` で CORS 項目が非表示になり、認証情報保存先の文言が `credentials.json` ベースになっていること。

## 完了条件

- 「追加（`Create workspace`）」がローカル新規作成のみ、「接続（`Connect remote`）」が `Storage`（`GitLab` / `S3-compatible` のみ）+ `Target Workspace ID` の既存リモート接続のみになっていること。
- 基本モーダルとリモートモーダルが 2 系統に分離され、相互遷移なしで最大 2 層になっていること。
- リモート設定モーダルには `Local` を含む 3 択が維持され、リモートからローカルへ切り替えられること。
- 一覧行の操作がプルダウンメニュー化され、Esc キー競合やスクロール領域でのクリッピングが起きないこと。
- `directEditOnly` の全呼び出し経路がリモートモーダルに直結されていること。
- 既存リモート接続時にリモート側 `workspace` メタデータが優先採用され、未存在時は `Target Workspace ID` が仮名になり、`missing` 時はエラー中断されること（単体テスト含む）。
- `S3NoticeConfirmDialog` の文言が Web / Tauri それぞれの実態に合っていること（`e2e/tauri-s3.spec.ts` での検証を含む）。
- Tauri 版で未認証リモート Workspace 時に `PublicAuthModal` を経由せず `Remote settings` モーダルへ直結することが `e2e/tauri-s3.spec.ts` で検証されていること。
- `npm run format:check`・`npm test`・`npm run build` がパスすること。
- ストア層・モーダル結合面に影響するため、対象範囲の `npx playwright test --project=blink`（Web ビルドおよび `VITE_TAURI=true` ビルドの `e2e/tauri-smoke.spec.ts`・`e2e/tauri-s3.spec.ts`）がパスすること。
