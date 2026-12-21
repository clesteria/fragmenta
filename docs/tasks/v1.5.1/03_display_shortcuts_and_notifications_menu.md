# Task 03: Display & layout ショートカットの Shift 化と通知メニュー統合

## 目的

`Display & layout` カテゴリの単一キーショートカットを `Shift` 併用に統一し、トップバーの独立したベル通知ボタンを右上メニュー（`Display and actions menu` / `appMenu`）内の項目へ統合する。

## 要件・仕様

- **ショートカット変更（`src/hooks/useGlobalShortcuts.ts`, `src/components/modal/ShortcutHelpModal.tsx`）**
  - `Toggle sidebar`: `b` → `Shift + B`
  - `Switch color theme`: `t` → `Shift + T`
  - `Switch layout`: `l` → `Shift + L`
  - `Toggle notifications`（旧 `Shift + B`）のキー割り当てを削除する。
  - `src/hooks/logicalFocus.ts` の `TopBarMenuId` 等から `'notifications'` の不要な参照と関連テストを整理する。
- **通知項目の右上メニュー統合（`src/components/layout/TopActionBar.tsx`）**
  - 独立したベル通知ボタンを廃止する。
  - `Display and actions menu`（`appMenu`）の2番目（`About this app` の直下）に `Notifications` 項目を常時配置し、通知0件時は非表示にせず `disabled` にする。
  - `Notifications` 項目を押下した際は、`appMenu` を閉じてから既存の通知ポップオーバーへ切り替える。
  - `Notifications` 行にベルアイコンや件数バッジは置かず（他メニュー項目と左端の揃えを統一）、通知が1件以上ある場合は既存の強調表現（`TopActionBar.tsx` の既存通知 UI で使用している `th-danger-soft` / `th-danger-text` 等のトークン）を流用して強調する。
  - 右上メニューボタン（`appMenu`）の強調ルールを以下とする。
    - `actions`（解決ボタン）付きの通知が存在する場合、緊急度が高いとみなしてメニューボタン背景色を赤（danger 系）にする。
    - 件数バッジは緊急度や `variant` に関わらず、通知が1件以上存在する限り表示する。
- **テスト更新**
  - 単体テスト: `useGlobalShortcuts.test.ts` / `useGridFocusAndShortcuts.test.ts` / `logicalFocus.test.ts` で `Shift + B / T / L` への変更・単一キー非発火・`'notifications'` 参照削除を更新する（キー判定は単体テストで網羅するため E2E は追加しない）。
  - E2E テスト変更: `e2e/byos-recovery-and-images.spec.ts` で独立ボタン `Notifications (` を直接クリックしている箇所を、`Display and actions menu` を開いて `Notifications` 項目を押す手順へ更新する。
  - E2E テスト追加: `Display and actions menu` の2番目に `Notifications` が常時存在し、通知0件時は `disabled` であること（および通知あり時に押すと `appMenu` が閉じて通知ポップオーバーへ切り替わること）を確認する。

## 完了条件

- `Shift + B` / `Shift + T` / `Shift + L` でそれぞれ Sidebar / Color theme / Layout が切り替わり、単一キー `b` / `t` / `l` では発火しないこと。
- `Display and actions menu` の2番目に `Notifications` が常時表示され、0件時は `disabled`、1件以上では `appMenu` を閉じて通知ポップオーバーを開けること。
- `appMenu` ボタンの背景色（`actions` 付き通知ありで danger 系）と件数バッジ（1件以上で常時表示）が期待通りに動作すること。
- `ShortcutHelpModal` の表記・関連単体テスト・対象 E2E テストが更新されていること。
- `npm test` および `npm run build` がパスすること。
