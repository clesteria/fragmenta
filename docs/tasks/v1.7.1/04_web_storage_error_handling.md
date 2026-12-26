# Task 04: `localStorage` / `sessionStorage` アクセスの例外ハンドリング統一

## 目的

[oauthPkce.ts](../../../src/byos/oauthPkce.ts)・[remoteConnect.ts](../../../src/byos/remoteConnect.ts)・[workspacesStore.ts](../../../src/stores/workspacesStore.ts) で不揃いまたは未対応になっている `localStorage` / `sessionStorage` アクセス時の `try/catch` ガードを統一し、ストレージ制限環境や容量超過時の未処理例外および失敗の自動再発を防ぐ。

## 要件・仕様

- **`oauthPkce.ts`**
  - 読み取り・削除系（`handlePkceCallback` 内の `sessionStorage.getItem` / `removeItem` および `JSON.parse(pendingRaw)`、`clearAuthToken` 内の `localStorage.removeItem` / `sessionStorage.removeItem` / スコープ付き削除時の `writeTokenMap` 呼び出し）は `try/catch` でフォールバック（`null` 扱い・no-op）する。破損 JSON の場合は `null` 扱い（セッション未検出エラー）へ倒す。
  - `startPkceLogin` の `sessionStorage.setItem(PKCE_PENDING_KEY, ...)` は、保存失敗のまま OAuth リダイレクトするとコールバック検証が必ず失敗するため、リダイレクト前にローカライズ済みエラーを投げて中断する。
  - `saveAuthToken` / `writeTokenMap` の書き込み失敗は、静かな状態不整合（リロードで未認証に戻る・リフレッシュトークンのローテーション失敗）を防ぐため、案 A（fail-fast）としてローカライズ済みエラーを投げて止める。なお `clearAuthToken` 内から呼ばれる `writeTokenMap` は削除系 no-op を優先し、呼び出し側で `try/catch` して握りつぶす。
- **`remoteConnect.ts`**
  - `savePendingRemoteConnectDraft` は既存どおり `typeof sessionStorage === 'undefined'` の場合は早期 return し、`sessionStorage` 存在時の `setItem` 失敗は保存失敗のままリダイレクトさせないよう、ローカライズ済みエラーを投げて中断する。
  - `clearPendingRemoteConnectDraft` は削除系のため `try/catch` で no-op にする。
- **`workspacesStore.ts`**
  - `readLocalWorkspaces`・`writeLocalWorkspaces`・`readActiveWorkspaceId` およびアクティブ ID 保存（`localStorage.setItem`）を `try/catch` でガードする。
  - 書き込み失敗時はメモリ上の状態で動作継続し、同一失敗を引き起こす再書き込みループを抑止する。
  - 通知経路は既存の `workspaceError`（[useNotePermalink.ts](../../../src/hooks/useNotePermalink.ts) の解決停止条件に使用）とは分離し、別シグナル（例: `workspaceStorageError`）として公開する。初期化時の書き込み失敗もこのシグナルの初期値へ反映する。
  - [App.tsx](../../../src/App.tsx) の `errorNotificationSources` へ独立キー（例: `key: 'workspace-storage'`）と `onDismiss`（シグナルクリア）を接続し、`sourceErrorNotifications` の重複通知抑止機構と連携させる。
- **単体テストの追加**
  - 例外発生時のフォールバック、fail-fast のエラー返却（ローカライズ済みメッセージ）、および再発抑止を各対応テストで検証する。

## 完了条件

- 上記 3 モジュールの Web Storage アクセスがすべて規定の例外ハンドリング方針で統一され、単体テストで検証されていること。
- `npm test` および `npm run build` がパスすること。
- `src/byos/`・`src/stores/` の永続化・認証経路を変更するため、対象範囲の `--project=blink` E2E（例: `e2e/byos-mock.spec.ts`, `e2e/bulk-and-workspaces.spec.ts`）がパスすること。
