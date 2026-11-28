# ポップオーバー・メニューの外クリック／Escape 閉じ制御の共通化

> [!NOTE]
> 付箋カードのコンテキストメニュー導入（[note_context_menu.md](./note_context_menu.md)）と連動して、メニュー系レイヤの閉じ制御を一元化する対象項目。

## 概要

ドロップダウンメニューやアクションメニューにおける「メニュー外クリックおよび `Escape` キーでの閉じる処理」を共通フック（例: `useDismissableLayer`）として切り出し、イベント登録方式・伝播制御のばらつきを解消する。

## 現状と課題

- コンテキストメニュー（`SidebarTagList.tsx` / `SidebarDeckSection.tsx`）とは別に、通常のメニュー開閉でも同様の閉じ処理が個別に実装されている。
  - `src/components/layout/SidebarWorkspaceSection.tsx`: `document.addEventListener('keydown', ...)` を使用し、伝播停止は行っていない。
  - `src/components/masonry/NoteCard.tsx`: `window.addEventListener('keydown', ...)` を使用し、`e.stopPropagation()` と `e.stopImmediatePropagation()` を呼んでいる。
- 登録対象（`document` vs `window`）や伝播停止の有無に微差があり、モーダルや他メニューと重なった際の挙動予測が難しい。

## 対応方針

- 対象要素の `ref`・開閉状態・`onClose` コールバックを受け取り、外クリック（`mousedown` / `pointerdown`）および `Escape` キーで閉じる共通フックを作成する。
- コンテキストメニュー基盤（`useContextMenu` 等）の閉じ制御も同じレイヤ閉じ仕組みを共有し、4 箇所（`SidebarTagList`・`SidebarDeckSection`・`SidebarWorkspaceSection`・`NoteCard`）を統一する。
- モーダル表示中など背面に他のレイヤがある場合に、`Escape` 押下で意図しない背面まで反応しないようイベント伝播・優先順位のルールを統一する。
