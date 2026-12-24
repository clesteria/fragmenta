# Task 01: TopActionBar の操作メニュー `role="menu"` 見直し

## 目的

`TopActionBar.tsx` の Display and actions menu パネルに付与されている `role="menu"` を、複合ウィジェットを含む非モーダルポップオーバーとして `role="dialog"` へ移行し、WAI-ARIA のロール構成（`menu` の子要素制約）との不整合を解消する。

## 要件・仕様

- **背景**
  - `src/components/layout/TopActionBar.tsx`（L790〜）のパネルは `role="menu" aria-label="Display and actions menu"` を指定しているが、内部に `role="menuitem"`（About this app / Notifications）、`role="switch"`（Bundle chained cards）、`role="group"`（Layout / Color theme / Language）、`role="listbox"`（Select accent color）、通常の `<button>`（Export / Import / Auto sync / Sync now / Unlock editing）が混在しており、`aria-required-children` に違反する。
  - 機能追加（`044a570` 以降）の積み上げで混在が進んだものであり、`eslint-plugin-jsx-a11y` は親子ロール構造を検査しないため静的解析でも検出されていなかった。
  - 同ファイル内の Notification list パネル（L660〜）は `role="dialog"` + `handleMenuArrowNavigation` で実装済みの前例となる。
- **パネルのロール変更**（`src/components/layout/TopActionBar.tsx`）
  - `role="menu"` を `role="dialog"` に変更する。非モーダルなポップオーバーとして扱い、`aria-modal` は付与しない。
  - `aria-label="Display and actions menu"` および `tabIndex={-1}` はそのまま維持する。
- **子要素の `role="menuitem"` 除去**
  - About this app / Notifications の `role="menuitem"` を外し、通常の `<button>` とする（`menu` 親を失った `menuitem` は `aria-required-parent` 違反になるため）。
  - `switch` / `group` / `listbox` / 通常 `<button>` は `dialog` 配下で妥当なため変更しない。
- **トリガーボタンへの `aria-haspopup` 付与**
  - Display and actions menu のトリガーボタンに `aria-haspopup="dialog"` を追加する（Notification list も同トリガーから開く `dialog` であり、既存の `aria-expanded={isActionMenuOpen() || isNotificationsOpen()}` と整合する）。
- **変更しないもの**
  - `handleMenuArrowNavigation`（ArrowUp / ArrowDown 循環）、`focusInitialMenuItem`、`useDismissableLayer`（外側クリック・Escape）は現行のまま維持する。`src/hooks/menuNavigation.ts` の `getMenuFocusableElements` は `button:not(:disabled)` を含むため、`menuitem` を外しても移動対象は変わらない。
  - Cards sort order メニュー（L559〜）は `role="menu"` + `role="menuitemradio"` のみで妥当なため対象外とする。
  - Escape で閉じた際のトリガーへのフォーカス復帰、トリガーのクリック経路で `focusInitialMenuItem` が呼ばれない点は既存挙動のため本タスクでは扱わない。
- **E2E テスト更新**
  - `e2e/public-single-workspace.spec.ts:120`: `getByRole('menu', { name: 'Display and actions menu' })` → `getByRole('dialog', { name: 'Display and actions menu' })`
  - `e2e/readonly-delivery.spec.ts:142`: 同上
  - `e2e/byos-recovery-and-images.spec.ts:296-304`:
    - `getByRole('menu', ...)` → `getByRole('dialog', ...)`
    - `actionMenu.getByRole('menuitem', { name: 'Notifications' })` → `actionMenu.getByRole('button', { name: 'Notifications' })`
    - `actionMenu.getByRole('menuitem').nth(1)` → `actionMenu.getByRole('button').nth(1)`
  - `getByRole('button', { name: 'Display and actions menu' })` でトリガーを押している他の E2E はアクセシブルネームを変えないため変更不要。

## 完了条件

- Display and actions menu パネルが `role="dialog"` となり、内部に `role="menuitem"` が残っていないこと。
- トリガーボタンに `aria-haspopup="dialog"` が付与されていること。
- `npm test`、`npm run lint`、`npm run build` がパスすること。
- `npx playwright test --project=blink` がパスすること。
- `docs/design_spec.md` / README にはロール記述がないため、ドキュメント更新は不要。
