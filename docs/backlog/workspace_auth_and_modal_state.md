# 未認証リモート Workspace 時の管理モーダル抑止と認証状態管理の整理

- **想定区分（目安）**: PATCH

## 概要

アクティブなリモート Workspace（S3 / GitLab）の認証を解除した際、通常の複数 Workspace モードでも Workspace 管理モーダルが開けなくなる結合を解消し、認証状態・操作可否の見通しを整理する。

## 現状と課題

- [src/domain/appMode.ts](../../src/domain/appMode.ts) の `resolveAppMode` で `canManageWorkspaces = canWrite && canSwitchWorkspaces` となっている。
- [src/App.tsx](../../src/App.tsx) で `isWorkspaceModalOpen={appMode().canManageWorkspaces && isWorkspaceModalOpen()}` と制御しているため、`workspacesEnabled = true` の通常モードであっても、アクティブなリモート Workspace が未認証になった瞬間（`isReadOnly = true` → `canWrite = false`）に Workspace 管理モーダルが開けなくなる。
- S3 と GitLab が混在する環境で認証の解除・切り替えを行うと、別 Workspace へ切り替えるまで設定変更や再認証が行えず、状態管理の見通しが複雑になっている。

## 対応方針

- 着手前に、公開閲覧モード（`workspacesEnabled = false` かつ未認証）での管理モーダル抑止と、通常モードでのアクティブ Workspace 書き込み可否（`canWrite`）を分離する仕様を詰める。
- 認証解除後の再認証・別 Workspace 管理の導線および `resolveAppMode` の責務を整理し、回帰テストを追加する。
