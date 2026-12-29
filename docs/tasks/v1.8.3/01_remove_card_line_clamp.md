# Task 01: 一覧・フォーカスビューでのカード本文の省略表示（line-clamp-12）を撤廃する

## 目的

一覧（Masonry）およびフォーカスビューのメインカードで、本文が 12 行を超えると末尾が「…」で省略される挙動を撤廃し、カードに書かれた内容を常に全文表示する。

## 要件・仕様

- **本文コンテナの省略表示撤廃**
  - [src/components/masonry/CardItem.tsx](../../../src/components/masonry/CardItem.tsx) の本文コンテナ（`markdown-body line-clamp-12 ...`）から `line-clamp-12` を削除し、一覧・フォーカスビュー双方で全文表示にする。
  - [src/components/modal/CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx) の中央カードは `CardItem` を再利用しているため、同一修正でフォーカスビュー側も全文表示になる。
- **対象外（既存維持）**
  - 関連ボトムシート（[CardRelatedSection.tsx](../../../src/components/modal/CardRelatedSection.tsx) の `line-clamp-6`）、PC 3 カラムの上流／下流カード（[CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx) の `line-clamp-2`）、編集モーダル内の連結先一覧（[CardLinksSection.tsx](../../../src/components/modal/CardLinksSection.tsx) の `line-clamp-2`）は省略表示を維持する。
- **レイアウト・テスト確認**
  - 長文カードや改行の多いカードが、一覧（Masonry）およびフォーカスビュー（PC 3 カラムのスクロール領域、モバイルの縦 1 列スクロール領域）のレイアウト・操作性を崩さないことを確認する。
  - 既存の単体テスト／E2E テストに `line-clamp-12` を前提としている箇所があれば現行仕様に合わせて更新する。

## 完了条件

- 一覧・フォーカスビューの双方で 12 行を超えるカード本文が省略されず全文表示されること。
- `npm test` および `npm run build` がパスすること。
- E2E テストを追加・変更した場合、またはストア層・リポジトリ層等の結合面を変更した場合は、対象範囲の `--project=blink` E2E がパスすること。
