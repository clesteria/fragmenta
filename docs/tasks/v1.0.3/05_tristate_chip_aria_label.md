# Task 05: TriStateChip の 3 状態（include / exclude / none）の aria-label 公開

## 目的

[ui_semantics_conventions.md](../../../docs/ui_semantics_conventions.md) 第4・5章に基づき、`TriStateChip` が持つ 3 状態（`none` / `include` / `exclude`）の意味をコード側で組み立てた `aria-label` として公開し、支援技術での判別と意味ベースのテスト検証を可能にする。

## 要件・仕様

- **TriStateChip の props・ラベル生成設計（[TriStateChip.tsx](../../../src/components/ui/TriStateChip.tsx)）**
  - 視覚表現とクリック循環の操作仕様は変更しない。
  - `sr-only` 等の補助 DOM 要素を追加せず、ボタン自身の `aria-label` をコードで生成して 3 状態の意味を公開する。
  - 呼び出し側の記述漏れを防ぐため、ラベル生成に必要な props（例：必須の `label: string`）を受け取り、`FilterBreadcrumbBar.tsx` の表記（`除外: ...` 等）に倣って `mode` に応じた `aria-label` を生成する。
- **呼び出し元の更新（[DeckModal.tsx](../../../src/components/modal/DeckModal.tsx)）**
  - 未分類・デッキ参照・タグの各 `TriStateChip` 呼び出しに適切なラベル情報を渡す。
- **テストの追加・更新**
  - 3 状態それぞれで期待する `aria-label` が出力されることを単体テストまたは E2E テストで検証する。

## 完了条件

- `TriStateChip` の 3 状態（`none` / `include` / `exclude`）がすべて異なる `aria-label` として公開されていること。
- 見た目・クリック循環の操作感が変わっていないこと。
- `npm test`、`npm run lint`、`npm run build`、および `npx playwright test` がパスすること。
