# Task 09: 検索条件 Exclude 表示の danger 色廃止

## 目的

`Exclude` 条件は破壊的操作・エラーではないため、`th-danger-*` の割り当てをやめて通常色へ統一する。

## 要件・仕様

- **`FilterBreadcrumbBar.tsx`**
  - PC 版（`inline`）・モバイル版（`vertical`）の `Exclude` チップ（各 7 箇所）から `border-th-danger-border bg-th-danger-soft text-th-danger-text` を外し、通常色（`border-th-border bg-th-surface text-th-text` 等）へ変更する。
  - 識別は既存の `Ban` アイコンと `Exclude:` テキストで行う（全チップ共通の `hover:line-through` は維持）。
- **`TriStateChip.tsx`**
  - `exclude` 状態から `border-th-danger-border bg-th-danger-soft text-th-danger-text` を外し、通常色＋既存の `line-through` で表現する。
- **`SidebarDeckSection.tsx`**
  - 除外状態の `Decks` 項目から `bg-th-danger-soft text-th-danger-text` を外し、通常色＋既存の `line-through` へ変更する（選択済み Deck の非表示化は次バージョン以降のバックログで扱う）。

- **テスト更新**
  - 色・CSS クラスのみの変更のため、E2E テストの新規追加は不要。既存の単体テスト（`TriStateChip.test.ts`, `FilterBreadcrumbBar.test.ts`）がパスすることを確認する。

## 完了条件

- `FilterBreadcrumbBar.tsx`・`TriStateChip.tsx`・`SidebarDeckSection.tsx` の `Exclude` 表示から `th-danger-*` が外れていること。
- `npm test` および `npm run build` がパスすること。
