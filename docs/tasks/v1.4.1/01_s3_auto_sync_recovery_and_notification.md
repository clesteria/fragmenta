# Task 01: S3 自動同期の取りこぼし修正と失敗時のベル通知アクション対応

## 目的

S3 自動更新有効時に未同期状態がメッセージなしで放置・固定される不具合を解消し、認証エラー停止および連続一時失敗時の回復導線をベル通知（アクションボタン付き）へ統一する。

## 要件・仕様

- **自動 push の取りこぼし解消（[byosSyncStore.ts](../../../src/stores/byosSyncStore.ts)）**
  - 5 秒デバウンス `setTimeout` コールバック内で早期 `return` した後に再試行されない穴を塞ぐ。
  - 30 秒ポーリングで `canAutoPush` かつ `hasPendingChanges()` かつ非抑止状態（オンライン・モーダル閉・Undo 非表示・競合なし・`visibilityState === 'visible'`・同期非実行中）であれば、`hasAutoPushTransientFailure()` の有無に関わらず自動 push を実行する。
  - `visibilitychange` リスナー（`onCleanup` で解除）を追加し、タブ復帰時および `isSyncing()` 変化時にも自動 push を再スケジュールする。
- **ベル通知への統一（[byosSyncStore.ts](../../../src/stores/byosSyncStore.ts)）**
  - 認証エラー停止通知（`S3_AUTO_SYNC_AUTH_NOTIFICATION_KEY`）と、一時エラーが 2 回連続で失敗した場合の通知を、同期競合通知（`SYNC_CONFLICT_NOTIFICATION_KEY`）と同じ構成（`dismissible: false`, `alsoToast: true`, アクションボタン付き）にする。
  - アクションボタンから手動同期（`Sync now` / 再試行）および未同期変更の破棄を行えるようにし、同期成功（`committed`）または破棄時に自動で通知を消去する。
  - 1 回目の一時エラーでは通知を出さず、裏での 30 秒再試行でノイズを抑える。
- **既存トースト・ボタン方針の維持**
  - `PendingSyncToast`（[useUiFeedbackState.ts](../../../src/hooks/useUiFeedbackState.ts)）は、自動同期有効時は非表示・手動同期時は表示のままとする。
  - [TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx) の手動同期ボタン（`disabled={isSyncing() || hasPendingChanges()}`）は変更しない。
- **テスト整備（[byosSyncStore.test.ts](../../../src/stores/byosSyncStore.test.ts)）**
  - タイマー発火時の早期 `return` 後の 30 秒ポーリング救済、`visibilitychange` / `isSyncing` 解除での再スケジュール、一時エラー 2 回連続失敗時のベル通知発火・解消、認証エラー通知のアクションボタン・消去不可ライフサイクルの単体テストを追加する。

## 完了条件

- 5 秒デバウンス発火時に抑止条件や `isSyncing()`・非可視状態でスキップされても、条件解除後または 30 秒ポーリングで自動 push が実行されること。
- 認証エラー停止および一時エラー 2 回連続失敗時に、競合通知と同じ形式のベル通知（消去不可・初回トースト・同期／破棄アクション付き）が表示され、解消時に自動消去されること。
- `npm test` および `npm run build` がパスすること。
