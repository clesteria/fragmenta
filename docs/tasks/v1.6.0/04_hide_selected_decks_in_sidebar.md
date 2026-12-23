# Task 04: サイドバー Decks の選択済み項目を Tags と同じく非表示にする

## 目的

サイドバー `Decks` で選択中（`Include` / `Exclude`）の項目を、`Tags` と同様に一覧から非表示にして挙動を統一する。

> [!NOTE]
> `Tags` の Pinned 機能オミット（[05_omit_pinned_tags.md](./05_omit_pinned_tags.md)）とあわせて、サイドバーの整理として実施する。

## 要件・仕様

- **選択済み Deck の非表示化**
  - [src/components/layout/SidebarDeckSection.tsx](../../../src/components/layout/SidebarDeckSection.tsx) で、選択中（`includedDeckIds` / `excludedDeckIds`）の Deck をサイドバー一覧から除外して `Tags` と挙動を統一する。
  - 選択の解除は `Tags` と同様に `FilterBreadcrumbBar` のチップから行う。
  - 全 Deck が選択中になり一覧が空になった場合も、Deck が存在しない初期状態と同様に `Decks` 見出しは残す。
- **右クリック `Move up` / `Move down` の非表示化**
  - 右クリックの `Move up` / `Move down` は全件の順序（`buildReorderedDecks`）基準で入れ替わるため、非表示の Deck を跨ぐ移動が見た目上 no-op になる。
  - Deck が 1 件でも選択中（`includedDeckIds.length > 0 || excludedDeckIds.length > 0`）の間は、コンテキストメニューから `Move up` / `Move down` を非表示とする。

## 完了条件

- `Include` / `Exclude` で選択中の Deck がサイドバー `Decks` 一覧から非表示になり、`FilterBreadcrumbBar` のチップから解除できること。
- 全 Deck が選択中の場合でも `Decks` 見出しが残ること。
- Deck が 1 件でも選択中の間、右クリックメニューの `Move up` / `Move down` が非表示になっていること。
- `npm test` および `npm run build` がパスすること。
- E2E テストを追加・変更した場合は、対象 spec がパスすること。
