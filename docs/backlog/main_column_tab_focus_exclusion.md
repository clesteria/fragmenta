# メインカラム内カード要素の Tab フォーカス対象外化

- **想定区分（目安）**: PATCH

> [!NOTE]
> メインカラム↔サイドバーの `Tab` 領域移動およびキーボードショートカット再編の本体は [keyboard_shortcuts_and_focus_navigation.md](./keyboard_shortcuts_and_focus_navigation.md) を参照。本項目はそれらの前提となる単体改修として独立して着手・確認できる。

## 概要

メインカラムのカード内に含まれる補助要素（タグボタン、画像リトライボタン、本文中リンク）を標準の `Tab` フォーカス順序から外し、Masonry レイアウトの視覚順と一致しない `Tab` 巡回を抑止する。

## 現状と課題

- [CardItem.tsx](../../src/components/masonry/CardItem.tsx) 内のタグボタン（`<button type="button">`）や画像リトライボタンがデフォルトの `Tab` フォーカス対象になっている。
- Masonry はカラム単位の DOM 構造（左列の上→下）で描画されるため、`Tab` を押しても横の列へ移動できず、視覚的な並び順と一致しない。
- カード上のタグ操作はサイドバーのタグ一覧でカバーされており、画像リトライボタンもページリロードで代替できるため、メインカラム一覧上でキーボードから辿る必要性が低い。
- [MarkdownRenderer.tsx](../../src/components/MarkdownRenderer.tsx) 内の本文中リンク（`<a>`）も一覧カード上でそのまま `Tab` 対象になっている。

## 対応方針

- [CardItem.tsx](../../src/components/masonry/CardItem.tsx):
  - カード上のタグ `<button>` に `tabIndex={-1}` を付与する（マウスクリックやボタンのセマンティクスは維持）。
  - 画像リトライボタンに `tabIndex={-1}` を付与する（ページリロードで代替可能）。
- [MarkdownRenderer.tsx](../../src/components/MarkdownRenderer.tsx):
  - optional prop（例: `disableLinkTabFocus?: boolean`）を追加し、一覧カード（[CardItem.tsx](../../src/components/masonry/CardItem.tsx)）および [CardRelatedSection.tsx](../../src/components/modal/CardRelatedSection.tsx) 表示時のみリンクへ `tabIndex={-1}` を付与する。
  - フォーカスビュー（[CardChainFocusModal.tsx](../../src/components/modal/CardChainFocusModal.tsx)）内の本文リンクは通常通り `Tab` 対象のまま維持する。

## 実装時の注意点

- クリックイベント（`onClick`）および外部リンク属性（`target` / `rel`）は変更しない。
- `CardItem`・`MarkdownRenderer` の既存単体テストが通ること、およびフォーカスビュー表示中に本文リンクへ `Tab` フォーカスが移ることを確認する。
