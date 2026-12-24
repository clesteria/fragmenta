# Task 02: 2 値状態フィルタの判断基準を UI セマンティクス規約へ追記

## 目的

サイドバー組み込みフィルタおよびカラーフィルタは、v1.0.3 の方針で視覚・意味ともに 2 値（適用中 / 未適用）へ統一済みだが、内部状態が 3 状態であるため監査で誤検出されやすい。`docs/ui_semantics_conventions.md` に一般的な判断基準を 1 文補足し、規約と実態の解釈を揃える。

## 要件・仕様

- **現状と経緯**
  - `src/components/layout/SidebarBuiltinFilters.tsx`（L113, L148, L188, L228）および `src/components/layout/SidebarQuickFilters.tsx`（L82）は内部的に Include / Exclude / 未適用の 3 状態を持つ。
  - [04_sidebar_filter_bistate_alignment.md](../v1.0.3/04_sidebar_filter_bistate_alignment.md)（v1.0.3）に基づき、見た目と意味（`aria-pressed={isActive()}`）はいずれも 2 値（適用中 / 未適用）に統一し、Include / Exclude の区別はパンくず側で公開する責務分離になっている。
- **変更内容**
  - 実装コードおよび既存 E2E テストは変更しない（方針 A）。
  - `docs/ui_semantics_conventions.md` 第 5 章「2値状態と3状態以上の使い分け」に、具体的なコンポーネント名・コードベース名へ依存しない判断基準の補足を 1 文追記する。
    - 例文: 「内部データが 3 状態以上であっても、当該 UI 要素が視覚・意味ともに 2 値（適用中／未適用）のみを表現し、詳細状態の公開を別 UI に委ねている場合は 2 値状態として扱う。」

## 完了条件

- `docs/ui_semantics_conventions.md` 第 5 章に上記判断基準が追記され、特定コンポーネント名へ依存していないこと。
- 実装コード・E2E テストに変更がないこと。
- ドキュメントフォーマットチェック（`npm run format:check`）がパスすること。
