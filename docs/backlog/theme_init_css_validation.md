# `theme-init.js` でのカスタムテーマ CSS 値検証

## 概要
初期描画時のフラッシュ防止用スクリプト `public/theme-init.js` において、`localStorage` から読み込んだカスタムテーマの色値に対するフォーマット検証を追加する。

## 現状と課題
- `src/domain/theme.ts` の `parseBase16Scheme` では `HEX_COLOR_RE`（`/^#?([0-9a-fA-F]{6})$/`）で厳格に 16 進カラーコードを検証している。
- 一方、`public/theme-init.js` では `localStorage`（`fragmenta_custom_theme_v1`）から取得した `palette[k]` に対して `typeof palette[k] === 'string'` のみを確認し、そのまま `root.style.setProperty('--b16-...', palette[k])` を実行している。
- `localStorage` が改ざんされた場合、意図しない CSS 値がカスタムプロパティへ注入される。

## 対応方針
- `public/theme-init.js` 内でも `/^#?[0-9a-fA-F]{6}$/` に一致する値のみ `style.setProperty` へ渡すように修正し、`src/domain/theme.ts` との検証一貫性を保つ。
