# Task 08: All clear と検索条件チップの連結造形とアイコン変更

## 目的

`All clear` ボタンのアイコンを簡潔な `X` に変更し、PC 版では `All clear`（丸）と検索条件チップ列が噛み合う一体感のある造形へ整理する。

## 要件・仕様

- **アイコン変更（`src/components/layout/FilterBreadcrumbBar.tsx`）**
  - PC 版・モバイル版ともに、`All clear` / `Clear all` ボタンのアイコンを `BrushCleaning` から `X` に変更する。
  - 色変更は保留とし、現状のトークンを維持する。
- **PC 版の連結造形（`src/components/layout/FilterBreadcrumbBar.tsx`）**
  - `All clear` ボタン（丸）の手前（`z-10` 等）の下に、横スクロールする条件チップ列が流れ込む構造にする。
  - チップ（または連結部）は、丸い `All clear` に噛み合う左倒し U 型の造形を目指す。
  - 左端フェードマスクは廃止し、右端フェードマスクのみ維持する。

- **テスト更新**
  - 既存の `aria-label="Clear all filters"` を維持し、対象 E2E テスト（`filters-and-decks.spec.ts`, `mobile-viewport.spec.ts`）がパスすることを確認する。

## 完了条件

- PC 版・モバイル版ともに `All clear` / `Clear all` のアイコンが `X` になっていること。
- PC 版で左端フェードがなくなり、条件チップ列が `All clear` の下に潜り込む連結構造で表示されること（右端フェードは維持）。
- `npm test` および `npm run build` がパスすること。
