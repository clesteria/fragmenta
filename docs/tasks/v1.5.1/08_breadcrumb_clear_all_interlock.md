# Task 08: All clear と検索条件チップの連結造形とアイコン変更

## 目的

`All clear` ボタンのアイコンを簡潔な `X` に変更し、PC 版では `All clear`（丸）と検索条件チップ列が噛み合う一体感のある造形へ整理する。

## 要件・仕様

- **アイコン変更（`src/components/layout/FilterBreadcrumbBar.tsx`）**
  - PC 版・モバイル版ともに、`All clear` / `Clear all` ボタンのアイコンを `BrushCleaning` から `X` に変更する。
  - 色は PC 版・モバイル版ともに `danger` トークン（`border-th-danger-border bg-th-danger-soft text-th-danger-text`）へ変更する。
- **PC 版の連結造形（`src/components/layout/FilterBreadcrumbBar.tsx`, `src/index.css`）**
  - `All clear` ボタン（丸）の手前（`z-10` 等）の下に、横スクロールする条件チップ列が流れ込む構造にする。
  - チップは B 案（`mask-image: radial-gradient(...)` による左端の凹み＋右端 `rounded-r-full` の凸）とし、`◯ ⊃ ⊃ ⊃` のように直前の丸みと噛み合って連なる造形にする（`-space-x-1` で連結、凹み内側で `border` が沿わないため枠なし塗りつぶし表現に統一）。
  - 左端フェードマスクは廃止し、右端フェードマスクのみ維持する。

- **テスト更新**
  - 既存の `aria-label="Clear all filters"` を維持し、対象 E2E テスト（`filters-and-decks.spec.ts`, `mobile-viewport.spec.ts`）がパスすることを確認する。

## 完了条件

- PC 版・モバイル版ともに `All clear` / `Clear all` のアイコンが `X` になり、`danger` トークンで表示されること。
- PC 版で左端フェードがなくなり、左端凹み・右端丸みの条件チップ列が `All clear` の下に潜り込む連結構造で表示されること（右端フェードは維持）。
- `npm test` および `npm run build` がパスすること。
