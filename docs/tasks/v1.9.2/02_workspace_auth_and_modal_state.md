# Task 02: 未認証リモート Workspace 時の管理モーダル抑止と認証状態管理の整理

## 目的

アクティブなリモート Workspace（S3 / GitLab）の認証を解除した際、通常の複数 Workspace モードでも Workspace 管理モーダルが開けなくなる結合を解消し、認証状態・操作可否の見通しを整理する。

> [!NOTE]
> Task 03（[03_remote_connect_form_simplification.md](./03_remote_connect_form_simplification.md)）と同じ領域（Workspace 管理モーダル・認証・リモート接続状態）を扱うため、合わせて整合を取って実装する。

## 要件・仕様

- **現状課題**
  - `src/domain/appMode.ts` の `resolveAppMode` で `canManageWorkspaces = canWrite && canSwitchWorkspaces` となっている。
  - `src/App.tsx` の `isWorkspaceModalOpen={appMode().canManageWorkspaces && isWorkspaceModalOpen()}` に加え、`src/components/modal/AppModals.tsx` の `<Show when={!props.isReadOnly && props.workspacesEnabled !== false && props.isWorkspaceModalOpen}>` および `src/components/layout/SidebarWorkspaceSection.tsx` の `<Show when={!props.isReadOnly}>` でも `isReadOnly` による管理モーダル抑止が残っている。
  - このため `workspacesEnabled = true` の通常モードであっても、アクティブなリモート Workspace が未認証になった瞬間（`isReadOnly = true` → `canWrite = false`）にサイドバーの管理メニューと Workspace 管理モーダルが閉じられ、開けなくなる。
- **仕様整理・実装方針**
  - `src/domain/appMode.ts` で、公開閲覧モード（`workspacesEnabled = false` かつ未認証）での管理モーダル抑止と、通常モードでのアクティブ Workspace 書き込み可否（`canWrite`）を分離し、`canManageWorkspaces` を `canSwitchWorkspaces` と整合させる。
  - `src/components/modal/AppModals.tsx` および `src/components/layout/SidebarWorkspaceSection.tsx`（経由元の `src/components/layout/Sidebar.tsx`・`src/App.tsx` を含む）の管理モーダル表示・開閉条件から `!isReadOnly` の重複ガードを除去し、`canManageWorkspaces` へ一本化する。
  - 通常モードで未認証リモート Workspace がアクティブな状態でも、管理モーダル内での基本設定（名前・アイコン・表示設定）の編集は制限せず許可する。ただし、未認証リモート Workspace（対象 Workspace の認証セッションが未成立）に対する基本設定変更時は、`src/stores/workspacesStore.ts` のスナップショット更新および `src/App.tsx` の `handleUpdateWorkspace` による `markPendingChanges()` の双方で `hasPendingChanges: true` を立てず、認証・同期時の `applyRemoteWorkspaceMeta` でリモート側 `workspace` メタデータによって上書きする（ローカル変更は破棄）。
  - 通常モードかつ未認証リモート時の認証・設定導線は以下の 3 箇所（`src/App.tsx` の `onRequireSettings` / `TopActionBar` 向け `onOpenStorageSettings`、`src/hooks/useWorkspaceOverlayFlows.ts` の `handleOpenStorageOrAuthSettings`）で分岐を共通化する:
    - Web 版（`import.meta.env.VITE_TAURI !== 'true'`）かつ `isReadOnly === true`: 現行どおり `PublicAuthModal` を開く。
    - Tauri 版（`import.meta.env.VITE_TAURI === 'true'`）または編集可能状態かつ `canManageWorkspaces === true`: `PublicAuthModal` を経由せず、アクティブ Workspace のリモート設定モーダルへ直結する（Task 03 のリモートモーダル直結経路と整合）。
  - `src/domain/appMode.test.ts` に回帰テストを追加し、`src/stores/workspacesStore.test.ts` / `src/hooks/useWorkspaceOverlayFlows.test.ts` に未認証リモート時のメタデータ変更・設定導線分岐のテストを追加する。
  - `e2e/byos-mock.spec.ts` 等の未認証リモート保存時のモーダル自動クローズ前提になっていた E2E 検証を更新する。

## 完了条件

- `workspacesEnabled = true` の通常モードでは、アクティブなリモート Workspace が未認証でも Workspace 管理モーダルを開き、別 Workspace の切り替え・再認証・設定変更ができること。
- 未認証リモート Workspace の基本設定を変更した際、`hasPendingChanges: true` を立てず、認証・同期後にリモート側 `workspace` メタデータで上書きされること。
- Web 版は `isReadOnly === true` で `PublicAuthModal` が開き、Tauri 版は `PublicAuthModal` を経由せずリモート設定モーダルが直接開くこと。
- 公開閲覧モード（`workspacesEnabled = false` かつ未認証）では管理モーダルが抑止されること。
- `npm run format:check`・`npm test`・`npm run build` がパスすること。
- ストア／モード判定・結合面に影響するため、対象範囲の `npx playwright test --project=blink` がパスすること。
