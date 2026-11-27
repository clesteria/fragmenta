# Task 04: `theme-init.js` でのカスタムテーマ CSS 値検証

## 目的

初期描画時のフラッシュ防止用スクリプト `public/theme-init.js` において、`localStorage` から読み込んだカスタムテーマの色値に対するフォーマット検証を追加し、`src/domain/theme.ts` との検証一貫性確保と不正な CSS 値注入の防止を図る。

## 要件・仕様

- **CSS カスタムプロパティ値の検証（`public/theme-init.js`）**
  - `localStorage`（`fragmenta_custom_theme_v1`）から取得した `palette[k]` について、`typeof palette[k] === 'string'` だけでなく `/^#?[0-9a-fA-F]{6}$/` に一致するか検証する。
  - 一致しないキーについては `root.style.setProperty('--b16-...', ...)` を実行せず無視（または `palette.base00` 不正時はカスタムテーマ適用自体をスキップして通常テーマへフォールバック）する。
  - 先頭 `#` が省略された値が保存されていた場合でも CSS カラーとして有効になるよう正規化方針を `src/domain/theme.ts` と揃える。
- **動作確認**
  - 不正値を含む `fragmenta_custom_theme_v1` が設定された状態でページ読込してもエラーにならず安全にフォールバックすることを確認する。

## 完了条件

- `public/theme-init.js` が 16 進 6 桁カラーコード以外の値を CSS カスタムプロパティへ設定しないこと。
- `npm test` および `npm run build` がパスすること。
