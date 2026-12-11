# Task 01: NoteCard の article 要素と aria-selected の整合性整理

## 目的

[ui_semantics_conventions.md](../../../docs/ui_semantics_conventions.md) の原則に基づき、`NoteCard` における `<article>` 要素への非適合な `aria-selected` 付与を解消し、WAI-ARIA 仕様に適合した形で選択状態を公開する。

## 要件・仕様

- **NoteCard のロールと選択状態の整理（[NoteCard.tsx](../../../src/components/masonry/NoteCard.tsx)）**
  - `<article>` 要素に直接 `aria-selected` を付与しない（`article` ロールでは `aria-selected` が許可されていないため）。
  - 付箋カードとしての文書構造（`<article>`）、既存の視覚デザイン、および E2E テストの `getByRole('article')` との整合を保ちつつ、`sr-only` 要素を追加せず `<article>` 自身の `aria-label` によって編集・一括選択時の「選択状態」を公開する。
- **E2E テストの更新（`e2e/`）**
  - 選択状態の検証がクラス名や非適合属性に依存せず、`<article>` に公開された意味（アクセシブルネーム / `aria-label` の変化）でアサートされることを確認・更新する。

## 完了条件

- `<article>` 要素に `aria-selected` が付与されていないこと。
- 選択状態の意味が WAI-ARIA 仕様に適合する形で公開されていること。
- `npm test`、`npm run lint`、`npm run build`、および `npx playwright test` がパスすること。
