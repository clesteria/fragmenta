# Task 04: App.tsx からの BYOS 同期・ポーリング・コンフリクトバナーの分離

## 目的

[src/App.tsx](../../../../src/App.tsx) に実装されている BYOS 同期制御（定期ポーリング・未同期ワークスペース集計・離脱警告・コンフリクト解決）と警告バナー JSX を専用フックおよびコンポーネントへ分離する。

## 要件・仕様

- **カスタムフック化（`src/hooks/useByosSync.ts`）**
  - `storedPendingWorkspaceIds` / `pendingWorkspaceIds`、`POLLING_INTERVAL_MS` による 30 秒間隔ポーリング（`isAnyModalOpen` による停止制御含む）、`beforeunload` 離脱警告、`syncConflict` 状態、および `handleSyncNow` / `handleResolveSyncAcceptRemote` / `handleResolveSyncForceOverwrite` を集約する。
  - Task 03 で整理した通知重複抑止との連携を含め、ポーリングのたびに閉じた警告が再表示されない仕様を維持する。
- **UI コンポーネント切り出し（`src/components/layout/SyncConflictBanner.tsx`）**
  - コンフリクト時に表示する警告バナー（`AlertTriangle` を含む JSX ブロック）を独立コンポーネントとして分離する。

## 完了条件

- `App.tsx` から BYOS 同期・ポーリング・離脱警告・コンフリクト解決ロジックとバナー JSX が分離されていること。
- ポーリング停止条件・離脱警告・コンフリクト解決の既存挙動が維持されていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
