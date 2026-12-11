# TriStateChip の 3 状態（include / exclude / none）の aria-label 公開

- **想定区分（目安）**: PATCH

## 概要

[ui_semantics_conventions.md](../ui_semantics_conventions.md) の原則（意味は HTML と ARIA で公開する）に基づき、`TriStateChip` が持つ 3 状態（`none` / `include` / `exclude`）の意味を `aria-label` で公開し、支援技術での判別と意味ベースのテスト検証を可能にする。

## 現状と課題

- `src/components/ui/TriStateChip.tsx` および呼び出し元の `src/components/modal/DeckModal.tsx` では、1 つの `<button>` をクリックして `none` → `include` → `exclude` → `none` と循環切り替えしている。
- 現在は `CHIP_STATE_CLASSES[mode]`（色・取り消し線等）だけで状態を表現しており、状態を示す ARIA 属性やテキストが付いていない（WAI-ARIA 上、`aria-pressed` は 2 値トグル向けのため 3 状態の「除外」には流用できない）。
- そのため、支援技術上は 3 状態の区別ができず、E2E テストでも意味ベースで状態を検証できない。

## 対応方針

- 見た目およびクリック循環の操作仕様は変更しない。
- 余分な DOM 要素（`sr-only` 用 `<span>` 等）を増やさず、コード側で `aria-label` を生成して意味を公開する。
- `TriStateChip` の props 設計を見直し（例：必須の `label` を受け取る等）、呼び出し側の記述漏れを防ぎつつ、`FilterBreadcrumbBar.tsx` の表記（`除外: ...` 等）に倣って `mode` に応じた `aria-label` を組み立てる。
