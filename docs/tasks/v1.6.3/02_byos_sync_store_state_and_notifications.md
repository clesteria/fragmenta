# Task 02: byosSyncStore の同期異常状態・リセット・実行ガード・通知同期の整理

## 目的

`src/stores/byosSyncStore.ts` 内で分散・重複している同期異常状態・リセット経路・自動同期の実行可否判定・通知同期を整理し、状態リセット漏れや判定条件・通知の不整合を構造的に防ぐ。ストア間の責務境界・外部インターフェース・データ形式は変更しない。

## 要件・仕様

- **同期異常状態の Discriminated Union 化（`src/stores/byosSyncStore.ts`）**
  - 並列に管理されている `syncConflict` / `isAutoSyncPausedByAuthError` / `transientFailureCount` を、単一の排他的な Discriminated Union（例: `idle` | `conflict` | `pausedAuth` | `transientFailure`（`count: number` を保持））へ統合する。
  - 戻り値の `syncConflict` / `isAutoSyncPausedByAuthError`（`src/App.tsx` および `src/hooks/useUiFeedbackState.ts` 等で参照）は派生アクセサで互換維持する。
- **リセット規則の一本化**
  - 現行 4 箇所に分散しているリセット処理（`byosConfig` 変更、`autoSyncEnabled` 有効化、`activeWorkspaceId` 変更、`hasPendingChanges === false`）を整理し、以下のケースごとのリセット対象の違いを明示的な単一のヘルパー／規則へ集約する。
    - `autoSyncEnabled` 有効化時: `transientFailure` のみ `idle` に戻す（`conflict` / `pausedAuth` は維持）。
    - `resumeAutoSync` / `byosConfig` 変更 / `hasPendingChanges === false` 時: `pausedAuth` / `transientFailure` を `idle` に戻す（`conflict` は維持し、競合解決処理中の `syncConflict` 保持に影響させない）。
    - `activeWorkspaceId` 変更時: `conflict` を含む全異常状態を `idle` に戻す。
- **自動同期の実行可否判定（ガード）の共通化**
  - デバウンス起動時・タイマー発火時・30 秒ポーリング発火時の 3 箇所に重複している条件式をヘルパー関数へ抽出する。
  - デバウンス側のみ一時失敗時に停止し、30 秒ポーリング側は再試行を兼ねて実行を許可する既存の挙動差分を、明示的な引数等で表現する。
- **通知同期 `createEffect` と `had*` フラグの整理**
  - `syncConflict` / `isAutoSyncPausedByAuthError` / `transientFailureCount >= AUTO_PUSH_TRANSIENT_NOTIFY_THRESHOLD` に並立している 3 本の通知同期 `createEffect` と 3 本の `had*` ミュータブルフラグ、および `resumeAutoSync()` 内の重複した `clearNotificationByKey` 呼び出しを、新 union に基づく単一の通知同期経路へ整理する。
- **対象外**
  - `src/stores/notesStore.ts` の `isSyncing` / `hasPendingChanges` / `error` は別ストアの直交状態・別責務のため本タスクの union には統合しない（競合解決処理中に `syncConflict` を保持したまま `isSyncing === true` でボタンを無効化する既存挙動を維持する）。
  - 既存データ形式・IndexedDB スキーマ・リモート JSON スキーマ・UI 表記の変更は行わない。
- **テスト**
  - `src/stores/byosSyncStore.test.ts` で、各状態遷移（`idle` → `conflict` / `pausedAuth` / `transientFailure`、`resumeAutoSync`、ワークスペース切替、`byosConfig` 変更、`autoSyncEnabled` 変更、`hasPendingChanges === false`）、通知の発生・クリア、デバウンス／ポーリングそれぞれの実行可否判定に回帰がないことを確認する。

## 完了条件

- `src/stores/byosSyncStore.ts` の同期異常状態・リセット規則・自動同期ガード・通知同期が上記方針に沿って整理されていること。
- 既存の同期・競合解決（解決中の `isSyncing` 無効化を含む）・認証一時停止・一時失敗再試行・手動同期・外部インターフェースに回帰がないこと。
- `npm test` および `npm run build` がパスすること。
