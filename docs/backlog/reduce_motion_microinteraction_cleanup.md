# マイクロインタラクション・小領域の reduced-motion 条件整理

## 概要

ボタン押下・ホバー、FAB 位置遷移、トグルスイッチ、付箋カード、フィルタパンくずバーなど、視差酔いを誘発しないマイクロインタラクションや極小領域に付与されている `motion-reduce` / `prefersReducedMotion()` 条件分岐を削除する。過剰な抑止による操作手応え・視認性の低下を防ぎ、コード量を簡素化することを目的とする。

## 現状と課題

- 各種ボタン・バッジ・FAB・トグルスイッチ・付箋カードに一律で `motion-reduce:transition-none` が付与されており、酔いを誘発しない色・影・不透明度の遷移まで 0ms で切り替わっている。
  - [IconButton.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/ui/IconButton.tsx)
  - [PendingSyncToast.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/PendingSyncToast.tsx)
  - [SidebarQuickFilters.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/SidebarQuickFilters.tsx)
  - [UndoToast.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/UndoToast.tsx)
  - [TopActionBar.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/TopActionBar.tsx)（各種ボタンおよび連結束ねトグルスイッチ）
  - [TagManageBar.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/TagManageBar.tsx)
  - [BulkActionBar.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/BulkActionBar.tsx)（編集 FAB）
  - [App.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/App.tsx)（新規作成 FAB）
  - [NoteCard.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/masonry/NoteCard.tsx)
- 一部のボタンやカードでは `transition-none` のみが効いて `active:scale-95` 等が残り、かえって瞬時にガクッと変形する違和感が生じている。
- [FilterBreadcrumbBar.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/FilterBreadcrumbBar.tsx) のチップ増減 FLIP と左右境界フェードは、モバイルではサイドバーに覆われ、タブレット・PC では画面占有率が極めて低い領域にもかかわらず `prefersReducedMotion()` と `motion-reduce:transition-none` の分岐が存在する。

## 対応方針

- 上記コンポーネントから `motion-reduce:transition-none` を削除し、色・影・不透明度および微小な押下・トグル動作の遷移を常時有効とする。
- `FilterBreadcrumbBar.tsx` から `prefersReducedMotion()` による FLIP スキップ条件と左右スクロール境界フェードの `motion-reduce:transition-none` を削除する。
- 削除後、各コンポーネントの単体テスト・表示確認およびビルド検証を行う。
