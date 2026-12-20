# Task 01: Pinned 組み込み属性フィルタの追加

## 目的

サイドバーの組み込み属性フィルタ（`Untagged` / `Image` / `Chained`）と同じ 3 状態（含む／除外／解除）モデルで `Pinned` を検索条件化し、次タスク（`02`）での `Pinned` / `Other` グループ分け廃止の前提を整える。

## 要件・仕様

- **ドメイン層・Deck 条件対応**
  - [facet.ts](../../../src/domain/facet.ts) に `pinnedOnly` / `excludePinned` 相当のフィルタ条件とファセット件数集計を追加する。
  - [deck.ts](../../../src/domain/deck.ts) の条件変換・保存・復元に同条件を統合する（既存の `chainedOnly` / `excludeChained` と同じ設計に揃える）。
- **ストア・状態管理**
  - [filtersStore.ts](../../../src/stores/filtersStore.ts)（および [notesStore.ts](../../../src/stores/notesStore.ts) での配線）に `Pinned` フィルタのシグナル・切替・解除・Undo スナップショットを追加する。
- **UI**
  - [SidebarBuiltinFilters.tsx](../../../src/components/layout/SidebarBuiltinFilters.tsx) および [Sidebar.tsx](../../../src/components/layout/Sidebar.tsx) に `Pinned` 項目（件数表示・クリックで含む・右クリック／長押しメニューで含む／除外）を追加する。
  - 並び順は `Untagged`, `Pinned`, `Chained`, `Image` とする。
  - `Pinned` が 0 件のときは `Image` / `Chained` と同様に `disabled`（薄く表示）にして機能の存在を明示する。
  - [FilterBreadcrumbBar.tsx](../../../src/components/layout/FilterBreadcrumbBar.tsx) および [filterBreadcrumbUtils.ts](../../../src/components/layout/filterBreadcrumbUtils.ts) に `Pinned` / `Exclude: Pinned` のチップ表示・解除処理・件数カウントを追加する。
- **テスト**
  - `facet.test.ts` / `deck.test.ts` / `filtersStore.test.ts` / `FilterBreadcrumbBar.test.ts` に含む・除外・両方指定・Deck 保存復元・Undo 復元のケースを追加する。
  - [filters-and-decks.spec.ts](../../../e2e/filters-and-decks.spec.ts) に `Pinned` 組み込みフィルタ（含む／除外／0 件時 `disabled`／Deck 保存復元）の E2E テストを追加する。

## 完了条件

- `Pinned` フィルタの「含む」「除外」「解除」が既存 3 項目と同じ操作感・チップ表示・Deck 条件で動作すること。
- 関連する単体テストがすべて追加・更新されていること。
- `npm test` および `npm run build` がパスすること。
