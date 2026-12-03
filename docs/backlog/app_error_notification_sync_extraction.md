# App.tsx からのソース別エラー通知集約・重複抑止の分離

## 概要

`src/App.tsx` 内で行っている `authError`・`workspaceError`・`error` の永続通知同期と重複抑止ロジックを、通知フック側または専用小フックへ分離する。

## 現状と課題

- `src/App.tsx` 内に `dismissedNotificationMessagesRef` を使った `syncSourceNotification` の `useEffect`、および `handleDismissNotification` / `handleClearAllNotifications` が約 65 行にわたって記述されている。
- ユーザーが一度閉じた同一エラーメッセージを再表示せず、エラー解消時に抑止をリセットする制御が `App.tsx` に露出している。

## 対応方針

- `src/hooks/useNotifications.ts` 側の補助機構または専用小フック（例: `useSourceErrorNotifications`）へ切り出し、`App.tsx` からはエラーソースを渡すだけの構成にする。
- 同一メッセージの重複再通知抑止および `'auth'` キー削除時の `setAuthError(null)` 連携を維持し、単体テストで動作を保証する。
