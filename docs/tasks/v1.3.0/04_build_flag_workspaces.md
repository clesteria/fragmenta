# Task 04: ワークスペース機能のビルド時オンオフフラグ追加

## 目的

公開ページ用途などで単一ワークスペースのみを提供したい場合に、ワークスペース機能一式をビルド時環境変数で無効化できるようにする。

## 要件・仕様

- **ビルド時フラグ**
  - ビルド時環境変数 `VITE_ENABLE_WORKSPACES`（既定 `true`）を導入し、公開モード（`resolvePublicWorkspaceEnvConfig().config !== null`）時に `false` が指定された場合のみワークスペース機能を無効化する（単一ワークスペース固定モード。通常モードや設定不備時は有効のまま維持する）。
  - 無効化時に固定表示するワークスペース ID は既存の環境変数 `VITE_PUBLIC_WORKSPACE_ID` をそのまま使用し、`localStorage` に他ワークスペースが残存していても切替・表示させない。
  - `src/vite-env.d.ts` および `.env.example` に `VITE_ENABLE_WORKSPACES` を追記する。
- **UI・コマンド・パーマリンクの制御**
  - 無効化時はサイドバーのワークスペース切替ドロップダウン・管理メニュー（`SidebarWorkspaceSection.tsx`）を静的タイトル表示のみとし、ワークスペース管理モーダル（`WorkspaceModal.tsx` 等）および関連操作を非表示・無効化する（ログインによる編集モード移行後も単一ワークスペース固定を維持する）。
  - パーマリンク（`src/domain/permalink.ts` および `src/App.tsx`）は、機能がオンのときは従来通り `?ws=<workspaceId>&note=<noteId>` を使用し、オフのときは `ws` を省略して `?note=<noteId>` のみを扱う（オフ時の `ws` 付き URL のリダイレクト互換は設けない。展開時も `ws` 検証をスキップして固定ワークスペースから対象カードを解決する）。

## 完了条件

- `VITE_ENABLE_WORKSPACES=false` の公開ビルドでワークスペース UI・ショートカットが非表示になり、単一ワークスペースのみが表示されること。
- パーマリンクがオン時は `ws`・`note` 付き、オフ時は `note` のみで動作すること。
- `npm test` および `npm run build` がパスすること。
