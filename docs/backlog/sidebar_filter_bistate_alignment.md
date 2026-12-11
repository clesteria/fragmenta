# サイドバーのフィルタ選択状態（2値表現と aria-pressed）の統一

- **想定区分（目安）**: PATCH

## 概要

[ui_semantics_conventions.md](../ui_semantics_conventions.md) の原則に基づき、`SidebarQuickFilters`（カラー・画像有無）および `SidebarTagList`（未分類）において、「含む／除外」で色分けしている適用中表示を単一の選択表現へ統一し、意味（`aria-pressed`）と見た目（`class`）の2値表現を一致させる。

## 現状と課題

- `src/components/layout/SidebarQuickFilters.tsx`（カラー・画像有無）および `src/components/layout/SidebarTagList.tsx`（「未分類」）のボタンは、`aria-pressed={isIncluded || isExcluded}` により意味上は「未選択／適用中」の2値として公開している。
- 一方で、見た目（`class`）は「含む（`accent` 系）」と「除外（`danger` 系）」で色・枠線を出し分けており、意味と見た目に乖離が生じている。
- 適用中の詳細（「含む」か「除外」か、および解除操作）は常時表示される `FilterBreadcrumbBar` 側が担っており、サイドバー（入力パレット側）で色分けまで管理する必然性が薄い。

## 対応方針

- `SidebarQuickFilters.tsx`（カラー・画像有無）および `SidebarTagList.tsx`（「未分類」）の適用中スタイルを、`include` / `exclude` を問わず単一の選択表示（アクセントカラー背景・枠等）に統一する。
- これにより、サイドバー側のボタンが示す意味（`aria-pressed`）と見た目（`class`）を純粋な2値（「未適用／適用中」）として1対1で一致させる。
