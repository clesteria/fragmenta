# App.tsx からの BYOS 同期・ポーリング・コンフリクトバナーの分離

## 概要

`src/App.tsx` に実装されている BYOS 同期制御（定期ポーリング・未同期ワークスペース集計・離脱警告・コンフリクト解決）と警告バナー JSX を専用フックおよびコンポーネントへ分離する。

## 現状と課題

- `src/App.tsx` 内に `storedPendingWorkspaceIds` / `pendingWorkspaceIds`、`POLLING_INTERVAL_MS` による 30 秒間隔ポーリング、`beforeunload` 離脱警告、`syncConflict` 状態、および `handleSyncNow` / `handleResolveSyncAcceptRemote` / `handleResolveSyncForceOverwrite` が約 180 行にわたって記述されている。
- 競合時に表示する警告バナー（`AlertTriangle` を含むブロック）も `App.tsx` の JSX 内に直接記述されている。

## 対応方針

- **カスタムフック化（例: `src/hooks/useByosSync.ts`）**:
  - ポーリング（`isAnyModalOpen` による停止制御含む）、未同期ワークスペース ID 収集、`beforeunload` 制御、同期・コンフリクト解決ハンドラを集約する。
  - `dismissedNotificationMessagesRef` との連携を含め、ポーリングのたびに閉じた警告が再表示されない仕様を維持する。
- **UI コンポーネント切り出し（例: `src/components/layout/SyncConflictBanner.tsx`）**:
  - コンフリクト時の警告バナー JSX を独立コンポーネントとして分離する。
