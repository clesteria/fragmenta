# Pinned と Normal のグループ分け表示廃止と Pinned 組み込みフィルタ化

- **想定区分（目安）**: MINOR

## 概要

メイン一覧における `Pinned` / `Other`（Normal）のグループ分け表示を廃止し、組み込み属性フィルタ（`Untagged` / `Image` / `Chained`）に `Pinned` を加えて検索条件化する。これにより、ソート条件とカード件数表示を上部固定バー下に追従させやすくし、ソート設定を単一系列へ簡素化する。

## 現状と課題

- [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) で `Pinned` と `Other` の 2 セクションに分かれ、それぞれ独立したソートメニュー・並び替えモーダル（`sortModalGroup: 'pinned' | 'normal'`）・折りたたみ状態を持っている。
- `Pinned` のカード数が増えると、常に上部へ固定表示するレイアウト前提が破綻し、通常カード一覧への到達性やスクロール時の見通しが悪化する。
- 上部固定バー（`TopActionBar` / `FilterBreadcrumbBar`）がスクロールコンテナの外（[App.tsx](../../src/App.tsx)）に配置されている一方、ソート条件とカード件数表示が各セクション内に分散しているため、スクロール中に追従表示させにくい。
- ソート順が `sortPrefs.pinned` / `sortPrefs.normal` および `pinned_sort_order` の 2 系列になっており、UI・ドメイン層（[chain.ts](../../src/domain/chain.ts)）とも分岐が多い。

## 対応方針

- **グループ分け表示の廃止**:
  - [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) の `Pinned` / `Other` セクション分割・折りたたみ・2 系統ソートコントロールを廃止し、単一の一覧として描画する。
  - 単一化されたソート条件とカード件数表示を上部固定バー下（スクロール領域外）へ追従配置できるように整理する。
- **組み込み属性フィルタへの `Pinned` 追加**:
  - [SidebarBuiltinFilters.tsx](../../src/components/layout/SidebarBuiltinFilters.tsx) の既存グループ（`Untagged` / `Image` / `Chained`）と同じ 3 状態（含む／除外／解除）モデルで `Pinned` を追加する。
  - 検索条件・[FilterBreadcrumbBar.tsx](../../src/components/layout/FilterBreadcrumbBar.tsx) のチップ・Deck 保存条件（[facet.ts](../../src/domain/facet.ts) / [deck.ts](../../src/domain/deck.ts)）へ統合する。
  - トグルで Pinned / Normal を排他的に切り替える案は、両方同時俯瞰ができずフィルタ併用時の混乱が大きいため採用しない。
- **ソート順 2 系列の簡素化と後方互換**:
  - ビュー設定（`sortPrefs`）および [chain.ts](../../src/domain/chain.ts) のソート処理から `pinned` 系列を廃止し、`normal` 側の単一ソートへ一本化する。
  - 永続化データ内の `pinned_sort_order` は [noteIntegrity.ts](../../src/domain/noteIntegrity.ts) が未知／旧フィールドで例外を投げない構造であるため、破壊的マイグレーションは行わず既存データに残っていてもエラーにせず無視する方針で後方互換を保つ。
- **テスト・ドキュメント更新**:
  - ドメインロジック（`facet.ts` / `deck.ts` / `chain.ts`）および関連 UI の単体テスト・E2E テストを更新する。
