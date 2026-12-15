# Task 02: コンテキストメニュー・操作バー・FAB の配色整理

- **区分**: PATCH

## 目的

サイドバーのコンテキストメニューにおける `Exclude`（赤色）および `Pin / Unpin`（黄色）、さらに操作バー・FAB における `Pin / Unpin`（黄色）の強調色を抑え、「削除＝赤、新規・編集＝アクセント、その他＝通常色（アイコンと文字色を統一）」の配色ルールへ揃える。

## 要件・仕様

- **コンテキストメニュー項目の通常色化**
  - `src/components/layout/SidebarQuickFilters.tsx`、`src/components/layout/SidebarDeckSection.tsx`、`src/components/layout/SidebarTagList.tsx` のコンテキストメニュー内にある `Include` の `<Filter>` アイコンから `text-th-accent` を外し、通常色へ変更する。
  - 同コンテキストメニュー内にある `Exclude` の `MenuItem` を `variant="danger"` から `variant="default"`（通常色）へ変更する。
  - `src/components/layout/SidebarTagList.tsx` のコンテキストメニュー内にある `Pin` / `Unpin` の `MenuItem` を `variant="warning"` から `variant="default"`（通常色）へ変更し、アイコンと文字色を通常色で統一する。
- **フローティングバー・FAB の `Pin / Unpin` 通常色化**
  - `src/components/layout/TagManageBar.tsx` の `Pin` / `Unpin` ボタンの `text-th-warning` を通常色（`text-th-dock-text`）へ変更する。
  - `src/components/ui/SingleCardActionFabs.tsx` および `src/components/layout/BulkActionBar.tsx` の `Pin` / `Unpin` FAB から `text-th-warning!` を外し、他の通常アクション FAB と同じ通常色（`SUB_FAB_CLASS`）へ統一する（FAB は削除＝赤、新規・編集＝アクセント、それ以外は通常色とする）。

## 完了条件

- コンテキストメニューの `Include`・`Exclude`・`Pin / Unpin`、フローティングバーの `Pin / Unpin`、FAB の `Pin / Unpin` が通常色（アイコン・文字色統一）で表示され、削除系・新規/編集系のみが意味色を持つ状態になること。
- `npm test` および `npm run build` がパスすること。
