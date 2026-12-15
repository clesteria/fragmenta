# Task 01: 画像・連結フィルタの組み込み軸化とサイドバー配置整理

- **区分**: MINOR

## 目的

サイドバーの `Untagged`・`Image`・`Chained` をカード属性による組み込みフィルタ（見出しなし）として最上段へ整理し、下部のクイックフィルタはカラー 7 色のみへシンプル化する。

## 要件・仕様

- **サイドバー構成の再編（[Sidebar.tsx](../../../src/components/layout/Sidebar.tsx) / [SidebarTagList.tsx](../../../src/components/layout/SidebarTagList.tsx) / [SidebarDeckSection.tsx](../../../src/components/layout/SidebarDeckSection.tsx)）**
  - 最上段に組み込みフィルタ（見出しなし：`Untagged` / `Image` / `Chained`）を縦リスト形式で配置し、1 件以上表示されている場合は `Decks` との間に区切り線を入れる。
  - 全体の並び順は上から `Filters（見出しなし）` → `Decks` → `Tags` → 下部カラーとする。
  - 下部固定の [SidebarQuickFilters.tsx](../../../src/components/layout/SidebarQuickFilters.tsx) はカラー 7 色のみを残し、従来の `With image` / `No image` ボタンは廃止する。
- **0 件時の表示制御**
  - `Untagged` は全ノート中のタグなし件数（`untaggedCount`）が 0 のときは従来通り非表示とする。
  - `Image` / `Chained` は 0 件時も非表示にせず Disabled 表示（操作不可の見た目）とし、直下の `Decks` のレイアウトシフトを防ぐ。
- **操作モデル・パンくず表記・ショートカット（[FilterBreadcrumbBar.tsx](../../../src/components/layout/FilterBreadcrumbBar.tsx) / [App.tsx](../../../src/App.tsx)）**
  - `Image` / `Chained` ともに左クリック＝Include、右クリック／長押しメニュー＝Include / Exclude に統一する。
  - 除外パンくず表記は他と合わせて `Exclude: Image` / `Exclude: Chained` とする。
  - `Chained` を含むすべての組み込みフィルタ単独有効時も、`ESC` キーでのフィルタ全解除および表示キー追従が機能するようにする。
- **Deck モーダル構成（[DeckModal.tsx](../../../src/components/modal/DeckModal.tsx)）**
  - 条件選択レイアウトをサイドバーの並びに揃え、上段を `Filters`（`Untagged` / `Image` / `Chained`）＋区切り線＋ `Decks` ＋ `Tags` とし、下段は `Color` 単独で横幅いっぱいに配置する。
- **ドメイン・ストア・Deck 拡張（`facet.ts` / `deck.ts` / `filtersStore.ts` / `notesStore.ts`）**
  - `Chained` フィルタの判定対象は現在のカード上の連結アイコン表示条件（`linkedCount > 0 || isLinked`、連結グループに属するカード全体）と同一とする。
  - `Deck` 条件へ連結フィルタを追加し、既存の保存済み `Deck` の `without_image` 等は互換正規化または非推奨扱いとする。
- **テスト整備**
  - `facet.test.ts` / `deck.test.ts` / `filtersStore.test.ts` / `FilterBreadcrumbBar.test.ts` 等に `Image` 1 ボタン化および `Chained` フィルタの単体テストを追加する。

## 完了条件

- サイドバーが `Filters（見出しなし）` → `Decks` → `Tags` → 下部カラーの構成で表示され、`Untagged` は 0 件時非表示、`Image` / `Chained` は 0 件時 Disabled 表示になること。
- `Image` / `Chained` ともに左クリックで Include、コンテキストメニューで Include / Exclude ができ、パンくずに `Image` / `Exclude: Image` / `Chained` / `Exclude: Chained` が表示されること。
- `npm test` および `npm run build` がパスすること。
