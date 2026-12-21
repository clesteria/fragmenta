# Display & layout ショートカットの Shift 化と通知メニュー統合

- **想定区分（目安）**: PATCH

## 概要

`Display & layout` カテゴリの単一キーショートカットを `Shift` 併用に統一し、トップバーのベル通知ボタンを右上メニュー（`Display and actions menu` / `appMenu`）内の項目へ統合する。

## 現状と課題

- `src/hooks/useGlobalShortcuts.ts` および `src/components/modal/ShortcutHelpModal.tsx` では、`Toggle sidebar` (`b`) / `Switch color theme` (`t`) / `Switch layout` (`l`) が単一キー割り当てになっており、他の `Display & layout` 系（`Shift + C / W / M / S`）と体系が揃っていない。
- `src/components/layout/TopActionBar.tsx` のベル通知ボタンは独立表示されており、`Shift + B` が割り当てられている。
- 通知は `src/hooks/notificationUtils.ts` の `PersistentNotification` として管理され、`variant: 'warning' | 'error'` と `actions?: NotificationAction[]` を持つ。

## 対応方針

- ショートカットを以下に変更する。
  - Toggle sidebar: `Shift + B`
  - Switch color theme: `Shift + T`
  - Switch layout: `Shift + L`
- `Toggle notifications` のキー割り当てを削除し、`src/hooks/logicalFocus.ts` の `TopBarMenuId` 等の不要な参照と関連テストを整理する。
- `Display and actions menu` の2番目（`About this app` の直下）に `Notifications` 項目を常時配置し、通知0件時は非表示にせず `disabled` にする。
- 右上メニューボタン（`appMenu`）の強調ルールを以下とする。
  - `actions`（解決ボタン）付きの通知が存在する場合、緊急度が高いとみなしてメニューボタン背景色を赤（danger 系）にする。
  - 件数バッジは緊急度や `variant` に関わらず、通知が1件以上存在する限り表示する。
- `src/components/modal/ShortcutHelpModal.tsx` の一覧表記および単体テスト（`useGlobalShortcuts.test.ts` / `useGridFocusAndShortcuts.test.ts`）を更新する。
