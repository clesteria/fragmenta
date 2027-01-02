# Task 09: `Notification list` のカードデザイン化とアクションボタン統一

## 目的

`Notification list` 内のアクションボタン付き通知 4 種において、推奨・ローカル保持操作（`Save` / `Sync now`）が埋没し、破壊的・注意を要するローカル破棄操作が目立つ主従逆転を解消する。あわせて通知項目を通常背景＋左ボーダーのカードデザインに統一し、任意の accent カラーを `primary` ボタンへ適用した際の背景色との衝突を防ぐ。

## 不変条件

- `StatusToast` の全面ティント配色（`bg-th-warning-soft` / `bg-th-danger-soft`）は変更しない（カード一覧・モーダル上での埋没を防ぐ）。
- 通知キー・排他制御・自動解除・`dismissible: false`・`isSyncing()` 連動 `disabled`・アクション押下時のパネル閉鎖（`setIsNotificationsOpen(false)`）は維持する。
- 各アクションの実行ハンドラ（`handleSyncNow` / `onRequestDiscardPendingChanges` / `handleDiscardPendingFromNotification` / `handleResolveSyncForceOverwrite` / `handleResolveSyncAcceptRemote`）自体は変更しない。
- ダーク・ライト双方およびユーザー設定の accent カラーで、テキスト・ボタンの視認性を維持する。

## 非対象・決定済みトレードオフ

- `StatusToast` を同じ通常背景＋左ボーダーのカードデザインに寄せる案は、背景のカード一覧やモーダルに重なって埋没するため採用しない。
- `Notification list` への新規通知種別追加、および通知ベル自体の配置・バッジ仕様変更は行わない。
- `s3-auto-sync-auth-error` / `s3-auto-sync-transient-error` の破棄処理に確認ダイアログを挟むかどうか等の挙動変更は別関心事のため行わない。
- 全 4 通知のボタン文言は、`sync-conflict` が `forceOverwrite: true` で他端末の更新を上書きする点をタイトル・本文の警告で担保したうえで、「左 = リモートへ書く / 右 = ローカルを破棄」の 2 択を一目で判別できるよう `Save to remote` / `Discard local` に統一する。
- 右ボタン（ローカル破棄）は幅（`w-80 sm:w-96`）の収まりと一貫性を優先して全 4 件 `Discard local` に統一し、`changes` は付与しない（`sync-conflict` でリモート最新読込を伴う点は通知本文の記述で補う）。

## 要件・仕様

- **1. `Notification list` 項目のカードデザイン化（`src/components/layout/TopActionBar.tsx`）**
  - 通知パネル本体（`role="dialog"`）の背景を `bg-th-surface` から `bg-th-bg` へ変更し、メインカラム背景（`bg-th-bg`）とカード（`bg-th-surface`）と同じ関係にする。
  - 通知項目（`<li>`）の全面ティント（`bg-th-warning-soft` / `bg-th-danger-soft`）をやめ、カード言語（`src/components/cardColors.ts` の `border-l-*`）に合わせた通常背景＋左ラベルボーダーへ変更する。
    - 共通: `border border-th-border border-l-4 bg-th-surface text-th-text`
    - `warning`: `border-l-th-warning`（アイコンは `text-th-warning`）
    - `error`: `border-l-th-danger`（アイコンは `text-th-danger`）
  - タイトルは `text-th-text-strong`、本文は親要素の `text-th-text` を継承し、既存の `item.title ? 'mt-0.5 opacity-90' : ''` を維持する。
  - 通知カード内の Dismiss ボタン（`×`）には `text-th-text-muted hover:text-th-text` を明示指定し、他の閉じるボタンの視覚的階層に揃える。
  - `ActionButton` の `variant === 'secondary'` に対する警告通知専用の色上書き（`border-th-warning-border bg-th-surface text-th-warning-text hover:bg-th-warning-soft`）は不要になるため削除する。

- **2. 通知アクションの型拡張（`src/hooks/notificationUtils.ts`）**
  - `NotificationAction['variant']` を `'secondary' | 'warning'` から `'primary' | 'secondary' | 'danger-soft' | 'warning'` へ拡張する（`src/hooks/` から `src/components/ui/ActionButton.tsx` への逆参照は行わず、`NotificationAction` 側でユニオン型として定義する）。
  - `areActionsEqual` の比較対象および既定値（`variant ?? 'secondary'`）は変更しない。

- **3. アクションボタンの左右役割・文言・`variant`・ハンドラ統一（`src/stores/byosSyncStore.ts`）**
  - **左ボタン（`actions[0]`）**: ローカル保持・保存・再試行 → `variant: 'primary'`（accent カラー）
  - **右ボタン（`actions[1]`）**: ローカル破棄 → `variant: 'danger-soft'`
  - **`sync-conflict` の配列順反転**: 現行では `actions[0]` がリモート採用、`actions[1]` がローカル上書きだが、統一後は `actions[0]` が `handleResolveSyncForceOverwrite`、`actions[1]` が `handleResolveSyncAcceptRemote` となる。

| 通知キー                       | 左ボタン（`actions[0]`） | 左 `variant` | 左ハンドラ                        | 右ボタン（`actions[1]`）                              | 右 `variant`  | 右ハンドラ                             |
| ------------------------------ | ------------------------ | ------------ | --------------------------------- | ----------------------------------------------------- | ------------- | -------------------------------------- |
| `pending-sync`                 | `Save to remote`         | `primary`    | `handleSyncNow`                   | `Discard local`                                       | `danger-soft` | `onRequestDiscardPendingChanges`       |
| `s3-auto-sync-auth-error`      | `Save to remote`         | `primary`    | `handleSyncNow`                   | `Discard local`（`discardPendingChanges` 有効時のみ） | `danger-soft` | `handleDiscardPendingFromNotification` |
| `s3-auto-sync-transient-error` | `Save to remote`         | `primary`    | `handleSyncNow`                   | `Discard local`（`discardPendingChanges` 有効時のみ） | `danger-soft` | `handleDiscardPendingFromNotification` |
| `sync-conflict`                | `Save to remote`         | `primary`    | `handleResolveSyncForceOverwrite` | `Discard local`                                       | `danger-soft` | `handleResolveSyncAcceptRemote`        |

- **4. テスト・差分検証**
  - `src/stores/byosSyncStore.test.ts`:
    - 4 通知すべてで `actions` の並び順（左 = ローカル保持、右 = ローカル破棄）、`label`、`variant`（左 `'primary'` / 右 `'danger-soft'`）、`onClick` 実行先、`disabled()` 連動をアサートする（特に `sync-conflict` の配列順反転に注意）。
    - `s3-auto-sync-auth-error` / `s3-auto-sync-transient-error` で `discardPendingChanges` 未指定時に `actions` が左ボタン 1 件のみになることもアサートする。
  - `e2e/byos-recovery-and-images.spec.ts`:
    - `pending-sync` の `Save` 参照（5 箇所）を `Save to remote`、`sync-conflict` の `Load latest (discard local)` を `Discard local`、`Overwrite with local` を `Save to remote` に更新する（`sync-conflict` の 2 箇所は他箇所と揃えて `notificationList.getByRole(...)` へスコープを絞る）。
  - `e2e/byos-mock.spec.ts`:
    - `pending-sync` の `Save` 参照（2 箇所）を `Save to remote` に更新する。
  - **視覚確認（ブラウザ目視）**:
    - ダーク・ライト双方（および accent カラー）で `Notification list` 項目が通常背景＋左ボーダー、かつテキスト・ボタン・Dismiss ボタンの視認性が保たれていること。
    - `StatusToast` が全面ティント配色（`bg-th-warning-soft` / `bg-th-danger-soft`）であること。

## 完了条件

- 上記「要件・仕様」およびマトリクスの全項目が、単体テスト / E2E / ビルド検査で確認済みであること。
- `Notification list` 項目がダーク・ライト双方（および accent カラー）で通常背景＋左ボーダーとして表示され、`StatusToast` が全面ティント配色（`bg-th-warning-soft` / `bg-th-danger-soft`）であること。
- 完了報告時に、マトリクス行と実装箇所・検証手段の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run build` 後に `npx playwright test e2e/byos-mock.spec.ts e2e/byos-recovery-and-images.spec.ts --project=blink` がパスすること。
