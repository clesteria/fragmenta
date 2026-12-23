# Task 01: 選択モード FAB（BulkActionBar）の横展開サブアクション改修

## 目的

選択モードの `BulkActionBar` で、関連する固定 2 択のアクションを親 FAB から横へサブボタン展開する構成に整理し、後続の `Move`（`Top` / `Bottom`）追加の受け皿とする。

## 要件・仕様

- **横展開サブアクションの導入**
  - [src/components/layout/BulkActionBar.tsx](../../../src/components/layout/BulkActionBar.tsx) で、`addTag` / `removeTag` / `color` / `pin` / `delete` が同列の丸アイコン FAB として並び、`addTag` / `removeTag` / `color` がポップオーバーで操作される現行構成を見直す。
  - 親 FAB から固定少数のサブアクションボタンを横方向へ展開する共通 UI パターンを導入する。
- **Tag アクションの統合とモーダル分離**
  - `Tag` を親 FAB とし、横展開で `Add` / `Remove` を選択できるように束ねる。
  - `Add` / `Remove` 選択後の実入力・タグ一覧選択 UI はモーダルへ分離する（可変長・入力を伴う操作を狭いフローティングから外す）。
- **既存仕様の維持**
  - `Color` のポップオーバー仕様は現状維持とする。
  - キーボードショートカット（`addTags` / `removeTags`、[src/hooks/useGridFocusAndShortcuts.ts](../../../src/hooks/useGridFocusAndShortcuts.ts) の `triggerAction` 経由）は横展開を経由せず、`Add` / `Remove` の各モーダルを直接開く。
- **実施順序**
  - 本タスクは [03_custom_sort_dnd_and_move_actions.md](./03_custom_sort_dnd_and_move_actions.md)（`Move` の `Top` / `Bottom` 追加）より先に実施する。

## 完了条件

- `BulkActionBar` で `Tag` 親 FAB から `Add` / `Remove` のサブアクションボタンが横展開でき、選択後に各モーダルが開くこと。
- `Color` のポップオーバー仕様が維持されていること。
- キーボードショートカット（`addTags` / `removeTags`）で各モーダルが直接開くこと。
- `npm test` および `npm run build` がパスすること。
- E2E テストを追加・変更した場合は、対象 spec がパスすること。
