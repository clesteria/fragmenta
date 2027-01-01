# Task 07: `PendingSyncToast` をベル常駐通知（`pushPersistentNotification`）へ移行

## 目的

画面下部に固定表示されている `PendingSyncToast` を撤去し、`Notifications` ベルの常駐通知（`dismissible: false` + `Save` / `Discard` アクション）へ移行する。未同期変更の可視化・操作経路を既存の `sync-conflict` 等と同じベル通知へ一本化し、下部固定 UI との競合やモバイル FAB の位置退避ロジックを整理する。

## 不変条件

- 既存の `Save`（`handleSyncNow`）と `Discard`（破棄確認ダイアログ `setIsConfirmingDiscard(true)`）の動作を維持する。
- 未同期変更がない状態、未認証時、または S3 自動同期が有効（`isS3AutoSyncActive()`）な間は常駐通知を表示しない。
- `isSyncing()` 中は通知内の `Save` / `Discard` アクションを無効化（`disabled`）する。
- `dismissible: false` のため個別 Dismiss および Clear all では消えず、未同期状態の解消・自動同期再開・ログアウト時に `clearNotificationByKey` で自動削除される。
- 既存の `sync.save` / `sync.discard` キーボードショートカットおよび画面上部の同期状態表示は維持する。

## 非対象・決定済みトレードオフ

- `UndoToast` の整理・廃止・ショートカット扱いは本タスクの対象外とする。
- 下部トーストコンテナ自体は `UndoToast` が残る間は維持する（空になった場合の撤去は `UndoToast` 側のタスクで行う）。
- 未同期状態への遷移時に `StatusToast` を追加発火させない（`alsoToast: false`。編集のたびにトーストが連発するのを防ぐため）。

## 要件・仕様

- **1. 表示・自動解除マトリクス**

| 認証状態 | `hasPendingChanges()` | `isS3AutoSyncActive()` | 同期異常通知（`sync-conflict` / `s3-auto-sync-auth-error` / `s3-auto-sync-transient-error`） | ベル常駐通知（`key: 'pending-sync'`）                                                              |
| -------- | --------------------- | ---------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 未認証   | 任意                  | 任意                   | 任意                                                                                         | 非表示（存在すれば `clearNotificationByKey`）                                                      |
| 認証済   | `false`               | 任意                   | 任意                                                                                         | 非表示（存在すれば `clearNotificationByKey`）                                                      |
| 認証済   | `true`                | `true`                 | 任意                                                                                         | 非表示（自動同期に委ねる／存在すれば `clearNotificationByKey`）                                    |
| 認証済   | `true`                | `false`                | 表示中                                                                                       | 非表示（二重表示・操作競合を防ぐため異常通知を優先し、`pending-sync` は `clearNotificationByKey`） |
| 認証済   | `true`                | `false`                | 非表示                                                                                       | 表示（`variant: 'warning'`、`dismissible: false`、`alsoToast: false`）                             |

- **2. 通知定義・アクション配線**
  - `key`: `'pending-sync'`（`SYNC_CONFLICT_NOTIFICATION_KEY` と同様に `PENDING_SYNC_NOTIFICATION_KEY` として定数化する）。
  - `variant`: `'warning'`、`dismissible: false`、`alsoToast: false`。
  - `title` / `message`: 未同期変更がある旨と保存・破棄できる旨（`getLocalizedText(locale, ...)` で日英対応し、`locale()` 変更時に通知を再発行して文言を追従させる）。
  - `actions`:
    - `Save`: `variant: 'secondary'`、`disabled: () => Boolean(options.isSyncing?.())`、`onClick: () => void handleSyncNow()`
    - `Discard`: `variant: 'warning'`、`disabled: () => Boolean(options.isSyncing?.())`、`onClick: () => options.onRequestDiscardPendingChanges?.()`（`App.tsx` から `() => setIsConfirmingDiscard(true)` を渡す）
  - 選択中やタグ管理モード中であってもベル通知側に保持する（旧 `PendingSyncToast` の選択バー・タグ管理バーによる非表示条件は不要になる）。
  - `byosSyncStore.ts` の既存 `activeIssueNotificationKey`（`sync-conflict` / `s3-auto-sync-auth-error` / `s3-auto-sync-transient-error`）と同じ単一 `createEffect` へ統合し、同期異常通知と `pending-sync` が同時に表示されないことを構造的に保証する（異常通知の遷移・解除時は `clearNotificationByKey` で切り替える）。
  - `src/components/layout/TopActionBar.tsx` の `Notification list` パネル内で通知アクションボタン（`action.onClick()`）をクリックした際は、`setIsNotificationsOpen(false)` でパネルを閉じる（既存の `notifications().length === 0` 自動クローズ、および個別 `Dismiss` / `Clear all` 時に残存通知があれば開いたままにする挙動は維持する）。

- **3. 旧コンポーネント・状態・位置調整の整理**
  - `src/components/layout/PendingSyncToast.tsx` を削除する。
  - `src/App.tsx` から `PendingSyncToast` の import と描画を削除し、`createByosSyncStore` に `onRequestDiscardPendingChanges: () => setIsConfirmingDiscard(true)` を配線する。
  - `src/stores/byosSyncStore.ts` に `PENDING_SYNC_NOTIFICATION_KEY`・`onRequestDiscardPendingChanges` オプション・上記マトリクスの通知同期ロジックを統合する（`isS3AutoSyncEligible(options.byosConfig()) && (options.autoSyncEnabled?.() ?? true) && !isAutoSyncPausedByAuthError()`）。
  - `src/hooks/useUiFeedbackState.ts` から `showPendingSyncToast`、`mobileFabPositionClass` の `PendingSyncToast` 分岐（`bottom-20 md:bottom-6`）、および未使用になる options（`isAuthenticated` / `hasPendingChanges` / `selectedNoteIds` / `isManagingTags` / `tagFacets`）を削除する（`App.tsx` 側の呼び出しも整合させる）。

- **4. 単体テスト**
  - `src/stores/byosSyncStore.test.ts` で以下をアサートする。
    - 上記マトリクス全 5 行（表示される 1 ケースと、`clearNotificationByKey` で解除される 4 ケース。異常通知 `sync-conflict` / `s3-auto-sync-auth-error` / `s3-auto-sync-transient-error` それぞれとの排他を含む）。
    - 通知オブジェクトに `key: PENDING_SYNC_NOTIFICATION_KEY`、`variant: 'warning'`、`dismissible: false`、`alsoToast: false`、`actions`（`Save` が `variant: 'secondary'`、`Discard` が `variant: 'warning'`）が含まれること。
    - `Save` / `Discard` の `onClick` 実行先（`handleSyncNow` / `onRequestDiscardPendingChanges`）が呼ばれること。
    - `isSyncing()` が `false` → `true` へ変化した際に `Save` / `Discard` 両方の `disabled()` 評価結果が `false` → `true` に連動すること。
    - `locale()` 切替時に `pending-sync` 通知の文言が再発行されて更新されること。
  - `src/hooks/useUiFeedbackState.test.ts` を更新し、未使用 options 削除後および `PendingSyncToast` 削除後の `mobileFabPositionClass` を検証する。

- **5. E2E テスト更新**
  - 削除対象の `PendingSyncToast` ボタン（`/Save unsynced changes to .../`）に依存している以下の spec を、`Display and actions menu` → `Notifications` → `Notification list` 内の `Save` 操作へ更新する。
    - `e2e/byos-mock.spec.ts`
    - `e2e/byos-recovery-and-images.spec.ts`（計 3 箇所）
  - `e2e/byos-recovery-and-images.spec.ts` の「未同期変更がある状態で `Notifications` メニュー項目が `disabled`」のアサーションを、現行仕様（未同期時点で `pending-sync` 通知が入るため `enabled`）に合わせて更新する。あわせて、通知 0 件時の `disabled` 検証自体は他 E2E に存在しないため、未同期変更作成前または同期完了後へ移して維持する。
  - `e2e/byos-recovery-and-images.spec.ts` または `e2e/byos-mock.spec.ts` で、通知アクションボタン（`Save` 等）クリック後に `Notification list` パネルが閉じることもアサートする。

## 完了条件

- 上記「要件・仕様」およびマトリクス全 5 行が、対応する単体テストで確認済みであること。
- `PendingSyncToast.tsx` が削除され、残存参照がないこと。
- 完了報告時に、要件・マトリクス行と実装箇所・検証手段（排他制御・`variant`・`onClick`・`disabled()` 連動・`locale()` 追従・E2E 更新）の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- ストア／フック・レイアウト配線変更および E2E 更新を含むため、`npm run build` 後に `npx playwright test e2e/byos-mock.spec.ts e2e/byos-recovery-and-images.spec.ts --project=blink` がパスすること。
