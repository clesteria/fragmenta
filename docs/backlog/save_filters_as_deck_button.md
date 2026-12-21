# パンくずリストからの現在条件 Deck 保存導線への移行

- **想定区分（目安）**: PATCH

## 概要

サイドバー `Decks` のインライン保存フォームを廃止し、パンくずリスト（PC・モバイル）に「現在の条件を引き継いだ `DeckModal` を開く」ボタンを配置する。

## 現状と課題

- `src/components/layout/SidebarDeckSection.tsx` では、`hasActiveFilters` の有無によって `Decks` 横の `+` ボタンが「インライン保存フォーム表示」と「`DeckModal` 起動」に分岐している。
- 現在の絞り込み条件はパンくずリスト側に表示されているため、保存の起点として文脈が離れており、インライン入力フォームの存在自体が分かりにくい。

## 対応方針

- パンくずリスト（`src/components/layout/FilterBreadcrumbBar.tsx`）に「現在の条件を Deck として保存」ボタンを追加する（`isReadOnly` 時は非表示）。
  - 押下時はインライン入力ではなく、現在の検索・絞り込み条件を初期値として引き継いだ `DeckModal` を開く。
  - モバイルの検索フローティング内（`variant="vertical"`）にも同じボタンを配置し、誤タップ防止のため `Active filters` の右（`All clear` から離した位置）に置く。
- `src/components/layout/SidebarDeckSection.tsx` のインライン保存フォームを削除し、サイドバーの `+` ボタンは常に新規作成の `DeckModal` を開く単一挙動へ整理する。
- `src/App.tsx` および `DeckModal.tsx` で、現在条件を初期値として渡せるように配線を更新する。
