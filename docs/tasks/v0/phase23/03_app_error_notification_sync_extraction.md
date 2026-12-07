# Task 03: App.tsx からのソース別エラー通知集約・重複抑止の分離

## 目的

[src/App.tsx](../../../../src/App.tsx) 内で行っている `authError`・`workspaceError`・`error` の永続通知同期と重複抑止ロジックを専用フックまたは [src/hooks/useNotifications.ts](../../../../src/hooks/useNotifications.ts) 側の補助機構へ分離し、`App.tsx` の通知制御を簡素化する。

## 要件・仕様

- **ソース別エラー通知同期の分離（`src/hooks/useSourceErrorNotifications.ts` または [src/hooks/useNotifications.ts](../../../../src/hooks/useNotifications.ts) への統合）**
  - `dismissedNotificationMessagesRef` を使った `syncSourceNotification` の `useEffect`、および `handleDismissNotification` / `handleClearAllNotifications`（約 65 行）を切り出し、`App.tsx` からはエラーソースを渡すだけの構成にする。
  - ユーザーが一度閉じた同一エラーメッセージを再表示せず、エラー解消時に抑止をリセットする制御を維持する。
  - `'auth'` キー削除時の `setAuthError(null)` 連携を維持する。
  - 後続の BYOS 同期フック分離でも抑止参照を連携できるよう、インターフェースを整理する。
- **単体テストの整備**
  - 同一メッセージの重複再通知抑止、エラー解消時のリセット、および手動削除時の連携動作を単体テストで保証する。

## 完了条件

- `App.tsx` からソース別エラー通知同期・重複抑止ロジックが分離され、既存の通知表示・抑止挙動が維持されていること。
- 単体テストが追加され、`npm test`、`npm run lint`、および `npm run build` がパスすること。
