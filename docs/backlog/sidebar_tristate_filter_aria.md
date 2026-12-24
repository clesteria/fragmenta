# サイドバー 3 状態フィルタの `aria-pressed` 表現整理

- **想定区分（目安）**: OTHER

## 概要

サイドバー内の組み込みフィルタおよびカラーフィルタにおいて、Include / Exclude / 未適用の 3 状態が 2 値 `aria-pressed` に丸められている点について、表現方針を整理・統一する。

## 現状と課題

- `src/components/layout/SidebarBuiltinFilters.tsx`（L113, L148, L188, L228）の Untagged / Pinned / Chained / Image ボタン、および `src/components/layout/SidebarQuickFilters.tsx`（L82）のカラーフィルタボタンは、内部的に Include / Exclude / 未適用の 3 状態を持つ。
- [04_sidebar_filter_bistate_alignment.md](../tasks/v1.0.3/04_sidebar_filter_bistate_alignment.md)（v1.0.3）の方針に基づき、見た目（色分け廃止）と意味（`aria-pressed={isActive()}`）はいずれも純粋な 2 値（適用中 / 未適用）に統一されており、Include / Exclude の区別はパンくず側で公開する責務分離になっている。
- しかし、`docs/ui_semantics_conventions.md` 第 5 章「2値状態と3状態以上の使い分け」に「内部状態が多値でも、当該 UI 要素が 2 値のみを表現している場合は 2 値扱いとする」旨の判断基準が明記されていないため、監査で誤検出されやすい。

## 対応方針

- 方針 A（現行の 2 値表現を維持）とし、実装コードおよび既存 E2E テストは変更しない。
- `docs/ui_semantics_conventions.md` 第 5 章「2値状態と3状態以上の使い分け」に、具体的なコンポーネント名・コードベース名へ依存しない判断基準の補足を 1 文追記する。
  - 例文: 「内部データが 3 状態以上であっても、当該 UI 要素が視覚・意味ともに 2 値（適用中／未適用）のみを表現し、詳細状態の公開を別 UI に委ねている場合は 2 値状態として扱う。」
