# Task 02: テーマ識別の .dark クラス廃止と data-theme への統一

## 目的

[ui_semantics_conventions.md](../../../docs/ui_semantics_conventions.md) 第6章に基づき、ダークテーマ識別における `.dark` クラスと `data-theme` 属性の二重管理を解消し、`data-theme` による `data-*` 識別へ統一する。

## 要件・仕様

- **Tailwind CSS / スタイル定義の統一（[index.css](../../../src/index.css)）**
  - `@custom-variant dark` を `[data-theme='dark']` 参照へ変更する（例：`@custom-variant dark (&:where([data-theme='dark'], [data-theme='dark'] *));`）。
  - `.dark`、`.dark[data-accent='amber']`、`.dark .markdown-body code` 等の `.dark` クラスセレクタを `[data-theme='dark']` 基準へ置き換える。
- **DOM 反映ロジックの統一（[useTheme.ts](../../../src/hooks/useTheme.ts)）**
  - `applyThemeToDocument` から `root.classList.toggle('dark', ...)` を削除し、`root.dataset.theme` と `root.dataset.accent` のみに一本化する。
- **単体テストの更新（[useTheme.test.ts](../../../src/hooks/useTheme.test.ts)）**
  - `.dark` クラス検証を削除し、`data-theme` および `data-accent` の検証へ更新する。

## 完了条件

- アプリケーションコード・CSS 内にテーマ識別用の `.dark` クラス参照・操作が残っていないこと。
- ライト／ダークテーマおよびアクセントカラー切替の表示が維持されること。
- `npm test`、`npm run lint`、`npm run build`、および `npx playwright test` がパスすること。
