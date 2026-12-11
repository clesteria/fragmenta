# eslint-plugin-jsx-a11y の導入と SolidJS 向け a11y Lint 設定

- **想定区分（目安）**: PATCH（`v1.0.3` 末尾での例外適用）

## 概要

[ui_semantics_conventions.md](../ui_semantics_conventions.md) 第8章の静的解析要件を担保するため、`eslint-plugin-jsx-a11y` を導入し、ARIA ロール・属性の適合性や非インタラクティブ要素のクリックハンドラを `npm run lint` で機械的に検知できるようにする。

> [!NOTE]
> Lint 設定自体はアプリのランタイム更新ではないが、UI セマンティクス関連の一連の是正対応と不可分にリグレッション防止を担うため、`v1.0.3` の末尾タスクとして適用する。

## 現状と課題

- `package.json` / `eslint.config.js` には `eslint-plugin-solid` が導入されているが、同プラグインにはアクセシビリティ（a11y）検証ルールが含まれていない。
- そのため、`NoteCard` の `<article aria-selected>` のような WAI-ARIA 仕様違反や、非ボタン要素への `onClick` 付与を静的解析で検知できていない。

## 対応方針

- `eslint-plugin-jsx-a11y` を `devDependencies` に追加し、`eslint.config.js` の `src/**/*.{ts,tsx}` 対象へ `flatConfigs.recommended` を組み込む。
- SolidJS の JSX 仕様（`for` 属性等）に合わせ、`settings['jsx-a11y'].attributes.for` に `['htmlFor', 'for']` を指定して誤検知を防ぐ。
- ESLint v10（`^10.16.0`）との `peerDependencies` 競合が発生する場合は、`package.json` の `overrides` 等で解消した上で動作を確認する。
- 既存の UI セマンティクス関連バックログ（`note_card_article_aria_selected.md` 等）の是正後に有効化し、`npm run lint` がエラーなしでパスする状態を確認して完了とする。
