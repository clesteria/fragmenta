# Task 02: `aria-label` の英語統一

## 目的

[ui_semantics_conventions.md](../../ui_semantics_conventions.md) およびハイブリッド言語方針に基づき、アプリケーション全体の `aria-label` を英語へ統一する。確認ダイアログの `DialogShell` `aria-label` 分離と `TriStateChip` の状態ラベル英語化も合わせて先行実施し、後続の視覚テキスト英語化タスクと差分を分離する。

## 要件・仕様

- **表記・命名ルール**
  - 英字ケーシングは **Sentence case**（文頭と固有名詞・略語のみ大文字）で統一する。
  - ボタン等の操作系 `aria-label` は **動詞 + 対象**（例: `New card`, `Edit card`, `Delete card`, `Copy card content`, `Open focus`）とし、視覚 UI が `New` / `Edit` のみであっても支援技術向けに操作対象を補う。
  - 主要用語は `Card` / `Chain` / `Focus` / `Storage` / `Untagged` / `All` を基準とする。
- **全コンポーネントの `aria-label` 英語化**
  - `src/App.tsx` および `src/components/` 配下に存在する `aria-label`（動的生成含む）をすべて上記の英語表現へ統一する。
  - `IconButton` 等で `title` と `aria-label` が同一 `label` prop を共有している箇所は、両者が同時に英語化される想定で統一する。
  - `aria-label` 以外の既存 `aria-*`（`aria-hidden`, `aria-expanded`, `aria-pressed`, `aria-live`, `aria-checked`, `aria-modal`, `aria-haspopup`, `aria-selected`）は言語非依存のため変更しない。
- **`ConfirmDialog` の `ariaLabel` 分離**
  - [ConfirmDialog.tsx](../../../src/components/modal/ConfirmDialog.tsx) の `DialogShell` に渡している `ariaLabel={props.title}` をやめ、`ariaLabel="Confirm"`（固定値）へ分離する。
  - 内側の `<h3>{props.title}</h3>` は 2 言語対応の本文見出しとして扱うため、本タスクでは変更しない。
- **`TriStateChip` の状態ラベル英語化**
  - [triStateChipUtils.ts](../../../src/components/ui/triStateChipUtils.ts) の `resolveTriStateChipAriaLabel` が返す接頭辞（`含む:` / `除外:`）を英語（`Include:` / `Exclude:`）へ変更し、[TriStateChip.test.ts](../../../src/components/ui/TriStateChip.test.ts) を更新する。
- **E2E テストの追従**
  - `e2e/` 配下で `aria-label` 属性や `getByRole('button', { name })` / `getByRole('dialog', { name })` により `aria-label` を参照しているロケータを新しい英語表現へ更新する。

## 完了条件

- `src/` 内の `aria-label` に日本語文字列が残っていないこと。
- すべての `aria-label` が Sentence case・`動詞 + 対象` ルールに沿っていること。
- `ConfirmDialog` が固定の `"Confirm"` `aria-label` を持ち、中の見出し `h3` と分離されていること。
- `npm test`、E2E テスト、および `npm run build` がパスすること。
