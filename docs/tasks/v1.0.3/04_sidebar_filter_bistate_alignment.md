# Task 04: サイドバーのフィルタ選択状態（2値表現と aria-pressed）の統一

## 目的

[ui_semantics_conventions.md](../../../docs/ui_semantics_conventions.md) 第5章に基づき、`SidebarQuickFilters`（カラー・画像有無）および `SidebarTagList`（未分類）における「含む／除外」の色分け表示を廃止し、意味（`aria-pressed`）と見た目（`class`）を純粋な 2 値（「未適用／適用中」）として一致させる。

## 要件・仕様

- **カラー・画像フィルタの選択表現統一（[SidebarQuickFilters.tsx](../../../src/components/layout/SidebarQuickFilters.tsx)）**
  - カラーボタンおよび画像有無ボタンの適用中スタイルを、`include` / `exclude` を問わず単一の選択表示（アクセントカラー系）へ統一する。
- **未分類フィルタの選択表現統一（[SidebarTagList.tsx](../../../src/components/layout/SidebarTagList.tsx)）**
  - 「未分類」ボタンの適用中スタイルを、`untaggedOnly` / `excludeUntagged` を問わず単一の選択表示（アクセントカラー系）へ統一する。
- **意味との一致維持**
  - 上記ボタンの `aria-pressed` が示す 2 値状態（未適用 `false`／適用中 `true`）と視覚表現が 1 対 1 で対応することを確認する（詳細条件「含む／除外」の表示・解除は `FilterBreadcrumbBar` 側が担う）。

## 完了条件

- `SidebarQuickFilters` および `SidebarTagList`（「未分類」）の適用中表示で「含む／除外」による色分けが廃止され、単一の選択表現になっていること。
- E2E テスト等を含む絞り込み・除外・解除の動作が正常に維持されること。
- `npm test`、`npm run lint`、`npm run build`、および `npx playwright test` がパスすること。
