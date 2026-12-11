# NoteCard の article 要素と aria-selected の整合性整理

- **想定区分（目安）**: PATCH

## 概要

[ui_semantics_conventions.md](../ui_semantics_conventions.md) の原則（意味は HTML と ARIA で公開する）に基づき、`NoteCard` における `<article>` 要素への `aria-selected` 付与と選択状態の表現を WAI-ARIA 仕様に適合する形へ整理する。

## 現状と課題

- `src/components/masonry/NoteCard.tsx` の `NoteCard` で、`<article>` 要素に直接 `aria-selected={!isReadOnly() ? isSelected() : undefined}` を付与している。
- WAI-ARIA 仕様上、`aria-selected` は `option` / `gridcell` / `row` / `tab` 等に許可される属性であり、`article` ロールには許可されていない。
- また、E2E テスト（`e2e/`）では付箋カードを `getByRole('article')` で参照しており、`<article>` のセマンティクス自体を安易に崩すとテストおよび支援技術上の文書構造と衝突する。

## 対応方針

- `<article>` に非適合な `aria-selected` を直接載せない形へ見直す。
- 付箋カードとしての意味（`<article>`）と、編集・一括選択モードにおける「選択状態」の意味の公開方法（視覚外テキストによる状態通知、または適切なロール・選択コントロールとの組み合わせ）を設計し、E2E テストの検証方法とあわせて更新する。
