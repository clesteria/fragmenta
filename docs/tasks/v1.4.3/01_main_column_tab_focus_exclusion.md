# Task 01: メインカラム内カード要素の Tab フォーカス対象外化

## 目的

メインカラムのカード内に含まれる補助要素（タグボタン、画像リトライボタン、添付画像の拡大ボタン、本文中リンク）を標準の `Tab` フォーカス順序から外し、Masonry レイアウトの視覚順と一致しない `Tab` 巡回を抑止する。

## 要件・仕様

- **カード内補助要素の条件付き `Tab` 対象外化**
  - [CardItem.tsx](../../../src/components/masonry/CardItem.tsx) はメインカラムとフォーカスビュー（[CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx)）で共有されているため、optional prop（例: `disableInnerTabFocus?: boolean`）を追加する。
  - `disableInnerTabFocus` が `true` のときのみ、以下の要素に `tabIndex={-1}` を付与する（マウスクリックおよびボタン／リンクのセマンティクスは維持）：
    - タグ `<button>`
    - 画像リトライボタン
    - 添付画像の拡大ボタン（`data-note-image-trigger`）
    - 本文 `MarkdownRenderer` への `disableLinkTabFocus` 伝播
  - メインカラム側の [CardChainUnit.tsx](../../../src/components/masonry/CardChainUnit.tsx) からのみ `disableInnerTabFocus={true}` を渡し、[CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx) からは未指定のままにする。
- **Markdown 本文リンクの条件付き `Tab` 対象外化**
  - [MarkdownRenderer.tsx](../../../src/components/MarkdownRenderer.tsx) に optional prop（例: `disableLinkTabFocus?: boolean`）を追加し、指定時のみリンク `<a>` へ `tabIndex={-1}` を付与する。
  - [CardItem.tsx](../../../src/components/masonry/CardItem.tsx)（`disableInnerTabFocus` 指定時）および [CardRelatedSection.tsx](../../../src/components/modal/CardRelatedSection.tsx) からの呼び出し時は `Tab` 対象外とする。
  - フォーカスビュー（[CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx)）内の本文リンクは通常通り `Tab` 対象のまま維持する。
  - クリックイベント（`onClick`）および外部リンク属性（`target` / `rel`）は変更しない。

- **E2E テスト追加**
  - [modals-and-shortcuts.spec.ts](../../../e2e/modals-and-shortcuts.spec.ts) に以下の検証を追加する：
    - メインカラム上のタグボタン・本文リンク・添付画像拡大ボタンが `tabindex="-1"` であること。
    - マウスクリックによるタグフィルタ適用および画像ライトボックス拡大が従来通り動作すること。
    - フォーカスビュー内のタグボタン・本文リンク・添付画像拡大ボタン・画像リトライボタンは `tabindex="-1"` になっていないこと。
    - `CardRelatedSection` 内の本文リンクが `tabindex="-1"` であること。
    - 画像 Blob 削除＋リロードにより表示した画像リトライボタンがメインカラムで `tabindex="-1"` であること。

## 完了条件

- メインカラム上のカード内タグボタン・画像リトライボタン・添付画像の拡大ボタン・本文リンクに `Tab` でフォーカスが移らないこと。
- フォーカスビュー内のカード要素（本文リンク・タグ・画像リトライ・添付画像拡大ボタン）には通常通り `Tab` でフォーカスが移ること。
- `CardRelatedSection` 内の本文リンクに `Tab` でフォーカスが移らないこと。
- マウス／タップによるタグクリック・画像リトライ・添付画像拡大・リンククリックが従来通り動作すること。
- [modals-and-shortcuts.spec.ts](../../../e2e/modals-and-shortcuts.spec.ts) に上記検証の E2E テストが追加されパスすること。
- `npm test` および `npm run build` がパスすること。
