# Task 09: 未同期変更トーストの導入と下部アクション優先度制御

## 目的

モバイルやサイドバー折りたたみ時でも外部ストレージ連携の未同期変更に気づいてすぐ保存・破棄できるよう、必要時のみ表示する未同期変更トーストを導入し、画面下部のアクション系 UI を優先度ベースの排他表示へ整理する。

## 要件・仕様

- **未同期変更トースト（`PendingSyncToast`）の新設**
  - `isAuthenticated && hasPendingChanges` のとき、画面下部に「未同期の変更あり」の案内と「保存（`onSyncNow`）」「破棄（`onDiscardPendingChanges`）」ボタンを備えたトーストを表示する（サイズスケールは Task 08 のトースト基準に統一、`isSyncing` 中の無効化・スピナー表示にも対応）。
- **画面下部アクション UI の排他表示**
  - `App.tsx` において画面下部に表示されるアクション UI の優先度を **`UndoToast` ＞ `BulkActionBar` ＞ `PendingSyncToast`** とし、最も優先度の高い 1 つのみを表示する（排他表示により `UndoToast` の `liftAboveBulkBar` 制御も不要になる場合は整理する）。
- **サイドバーフッターの整理**
  - `src/components/layout/Sidebar.tsx` のフッターから「未同期の変更を破棄（`RotateCcw`）」ボタンおよび保存ボタンの警告ハイライトを外し、「最新の状態に更新（`RefreshCw`）」ボタンのみをサイドバーフッターへ残す。

## 完了条件

- 未同期変更がある場合に画面下部へ保存・破棄トーストが表示され、`UndoToast` や `BulkActionBar` の表示中は自動で譲って非表示になり、それらが閉じたら再表示されること。
- トーストから未同期変更の保存および破棄（確認ダイアログ含む）が正常に動作すること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
