# 画像フィルタの 1 ボタン化と連結（Chained）フィルタ追加

- **想定区分（目安）**: MINOR

## 概要

サイドバー下部の画像フィルタを `With image` / `No image` の 2 ボタンから `Image` 1 ボタン（Include / Exclude）へ統合し、空いた領域へ連結カード用の `Chained` フィルタを追加する。

## 現状と課題

- [SidebarQuickFilters.tsx](../../src/components/layout/SidebarQuickFilters.tsx#L107-L155) では `With image` と `No image` のそれぞれに Include / Exclude があり、他フィルタ（[SidebarTagList.tsx](../../src/components/layout/SidebarTagList.tsx) の `Untagged` 等）と操作モデルが揃っていない。
- 連結カードのみ／非連結カードのみを抽出・除外するフィルタが現状存在しない。

## 対応方針

- `Image` ボタン 1 つで左クリック＝Include（画像あり）、コンテキストメニュー＝Include / Exclude（画像なし）を切り替えられるようにし、既存の保存済み `Deck` 条件（`without_image` 等）に対する互換正規化を入れる。
- 空いた領域に `Chained` ボタンを配置し、同様に Include / Exclude で連結カードを絞り込めるようにする（`facet.ts` / `deck.ts` / `filtersStore.ts` / `FilterBreadcrumbBar.tsx` へ条件追加）。
