# TopActionBar の操作メニュー `role="menu"` 見直し

- **想定区分（目安）**: PATCH

## 概要

`TopActionBar.tsx` の Display and actions menu パネルに付与されている `role="menu"` を、複合ウィジェットを含む非モーダルポップオーバーとして `role="dialog"` へ移行し、WAI-ARIA のロール構成（`menu` の子要素制約）との不整合を解消する。

## 現状と課題

- `src/components/layout/TopActionBar.tsx`（L790〜）のパネルは `role="menu" aria-label="Display and actions menu"` を指定しているが、内部に以下が混在している。
  - `role="menuitem"`: About this app / Notifications
  - `role="switch"`: Bundle chained cards
  - `role="group"`: Layout / Color theme / Language（内部は `aria-pressed` 付き `<button>`）
  - `role="listbox"`: Select accent color（トリガーは `aria-haspopup="listbox"`）
  - 通常の `<button>`: Export / Import / Auto sync / Sync now / Unlock editing
- WAI-ARIA 仕様上、`role="menu"` のインタラクティブ子要素は `menuitem` / `menuitemcheckbox` / `menuitemradio` に限られるため、上記構成は `aria-required-children` に違反する。
- 機能追加（`044a570` 以降）の積み上げで混在が進んだものであり、意図的な例外として決めた経緯はない。`eslint-plugin-jsx-a11y` は親子ロール構造を検査しないため静的解析でも検出されていなかった。
- メニューのトリガーボタン（L622〜）は `aria-expanded` を持つが `aria-haspopup` を持たない。
- 同ファイル内の Notification list パネル（L660〜）は `role="dialog"` + `handleMenuArrowNavigation` の構成で既に実装されており、同種ポップオーバーの前例となる。

## 対応方針

### 変更内容（確定）

- **パネルのロール変更**（`src/components/layout/TopActionBar.tsx`）
  - `role="menu"` を `role="dialog"` に変更する。非モーダルなポップオーバーとして扱い、`aria-modal` は付与しない。
  - `aria-label="Display and actions menu"` および `tabIndex={-1}` はそのまま維持する（トリガーボタンのアクセシブルネームと揃え、E2E のボタン指定への影響を避ける）。
- **子要素の `role="menuitem"` 除去**
  - About this app / Notifications の `role="menuitem"` を外し、通常の `<button>` とする（`menu` 親を失った `menuitem` は `aria-required-parent` 違反になるため）。
  - `switch` / `group` / `listbox` / 通常 `<button>` は `dialog` 配下で妥当なため変更しない。
- **トリガーボタンへの `aria-haspopup` 付与**
  - Display and actions menu のトリガーボタンに `aria-haspopup="dialog"` を追加する（Notification list も同トリガーから開く `dialog` であり、既存の `aria-expanded={isActionMenuOpen() || isNotificationsOpen()}` と整合する）。

### 変更しないもの（確定）

- **キーボード操作・フォーカス・閉じ制御**: `handleMenuArrowNavigation`（ArrowUp / ArrowDown 循環）、`focusInitialMenuItem`、`useDismissableLayer`（外側クリック・Escape）は現行のまま維持する。
  - `src/hooks/menuNavigation.ts` の `getMenuFocusableElements` は `button:not(:disabled)` を含むため、`menuitem` を外しても移動対象は変わらない。
  - Notification list（`role="dialog"`）で同じ矢印キー移動を採用済みのため、操作感の一貫性も保たれる。
- **Cards sort order メニュー**（L559〜）: `role="menu"` + `role="menuitemradio"` のみで構成されており WAI-ARIA 上妥当なため対象外とする。
- **既存挙動の範囲外改善**: Escape で閉じた際のトリガーへのフォーカス復帰、トリガーのクリック経路で `focusInitialMenuItem` が呼ばれない点は、ロール変更と独立した既存挙動であり本項目では扱わない。

### E2E テストの更新対象（確定）

- `e2e/public-single-workspace.spec.ts:120`: `getByRole('menu', { name: 'Display and actions menu' })` → `getByRole('dialog', { name: 'Display and actions menu' })`
- `e2e/readonly-delivery.spec.ts:142`: 同上
- `e2e/byos-recovery-and-images.spec.ts:296-304`:
  - `getByRole('menu', ...)` → `getByRole('dialog', ...)`
  - `actionMenu.getByRole('menuitem', { name: 'Notifications' })` → `actionMenu.getByRole('button', { name: 'Notifications' })`
  - `actionMenu.getByRole('menuitem').nth(1)` による「2 番目が Notifications」の検証は、`actionMenu.getByRole('button').nth(1)` に置き換える（先頭が About this app である前提は現行と同じ）。
- `getByRole('button', { name: 'Display and actions menu' })` でトリガーを押している他の E2E（`import-export.spec.ts` / `byos-mock.spec.ts` / `sort-order.spec.ts` 等）は、トリガーのアクセシブルネームを変えないため変更不要。

### 確認事項

- 変更後に `npm test` / `npm run lint` / `npm run build` / `npx playwright test --project=blink` がパスすること。
- `docs/design_spec.md` / README にはロール記述がないため、ドキュメント更新は不要。
