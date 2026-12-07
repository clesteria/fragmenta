# Task 01: マイクロインタラクション・小領域の reduced-motion 条件整理

## 目的

ボタン押下・ホバー、FAB 位置遷移、トグルスイッチ、付箋カード、フィルタパンくずバーなど、視差酔いを誘発しないマイクロインタラクションや極小領域に付与されている `motion-reduce` / `prefersReducedMotion()` 条件分岐を削除する。過剰な抑止による操作手応え・視認性の低下を防ぎ、コード量を簡素化する。

## 要件・仕様

- **汎用ボタン・FAB・トグル・カードの `motion-reduce:transition-none` 削除**
  - 以下コンポーネントから `motion-reduce:transition-none` を削除し、色・影・不透明度および微小な押下・トグル動作の遷移を常時有効とする。
    - [IconButton.tsx](../../../../src/components/ui/IconButton.tsx)
    - [PendingSyncToast.tsx](../../../../src/components/layout/PendingSyncToast.tsx)
    - [SidebarQuickFilters.tsx](../../../../src/components/layout/SidebarQuickFilters.tsx)
    - [UndoToast.tsx](../../../../src/components/layout/UndoToast.tsx)
    - [TopActionBar.tsx](../../../../src/components/layout/TopActionBar.tsx)（各種ボタンおよび連結束ねトグルスイッチ）
    - [TagManageBar.tsx](../../../../src/components/layout/TagManageBar.tsx)
    - [BulkActionBar.tsx](../../../../src/components/layout/BulkActionBar.tsx)（編集 FAB）
    - [App.tsx](../../../../src/App.tsx)（新規作成 FAB）
    - [NoteCard.tsx](../../../../src/components/masonry/NoteCard.tsx)
- **フィルタパンくずバーの条件分岐削除**
  - [FilterBreadcrumbBar.tsx](../../../../src/components/layout/FilterBreadcrumbBar.tsx) から `prefersReducedMotion()` によるチップ増減 FLIP スキップ条件および左右スクロール境界フェードの `motion-reduce:transition-none` を削除する。

## 完了条件

- `prefers-reduced-motion: reduce` 環境でも上記 UI の色・影・押下・トグル・パンくずバーの遷移が滑らかに動作すること。
- 不要になった `prefersReducedMotion` の import が対象ファイルから除去されていること。
- `npm test` および `npm run build` がパスすること。
