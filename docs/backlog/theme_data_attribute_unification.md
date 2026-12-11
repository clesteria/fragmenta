# テーマ識別の .dark クラス廃止と data-theme への統一

- **想定区分（目安）**: PATCH

## 概要

[ui_semantics_conventions.md](../ui_semantics_conventions.md) の原則（実装は `data-*` で識別する／見た目は `class` で表現する）に基づき、ダークテーマ識別における `.dark` クラスと `data-theme` 属性の二重管理を解消し、`data-theme` へ統一する。

## 現状と課題

- `src/hooks/useTheme.ts` の `applyThemeToDocument` で、`root.classList.toggle('dark', resolvedTheme === 'dark')` と `root.dataset.theme = resolvedTheme` の両方を書き込んでいる。
- `src/index.css` でも `@custom-variant dark (&:where(.dark, .dark *));`、`.dark`、`.dark[data-accent='amber']`、`.dark .markdown-body code` などの `.dark` クラス参照と、`[data-accent='...']` や `[data-theme-custom='true']` などの `data-*` 属性参照が混在している。
- `src/hooks/useTheme.test.ts` も `.dark` クラスの存在を前提に検証している。

## 対応方針

- `src/index.css` の `@custom-variant dark` および `.dark` セレクタを `[data-theme='dark']` 基準へ置き換える。
- `src/hooks/useTheme.ts` の `applyThemeToDocument` から `root.classList.toggle('dark', ...)` を削除し、`data-theme` / `data-accent` による `data-*` 識別に一本化する。
- `src/hooks/useTheme.test.ts` の期待値を `data-theme` 基準へ更新し、ライト／ダーク切替の描画が維持されることを確認する。
