# Task 07: 本番ビルド時の `theme-init.js` 警告の整理

## 目的

`npm run build` 実行時に Vite が出力する `index.html` 内の `./theme-init.js` に関する警告について、既存のテーマ初期化および CSP 要件を維持したまま解消または扱いの明確化を行う。

## 要件・仕様

- **現状の制約の確認**
  - `index.html` の `<script src="./theme-init.js"></script>` は初期描画時のテーマちらつき防止と本番 CSP（`script-src 'self'`）準拠のため、`public/theme-init.js` を外部静的スクリプトとして同期読み込みしている。
  - `vite build` 時に `<script src="./theme-init.js"> in "/index.html" can't be bundled without type="module" attribute` という警告が出力される。
- **対応方針**
  - Vite の HTML 変換フック（`vite.config.ts` の `transformIndexHtml` 等）でのスクリプトタグ注入など、CSP 要件と初期描画時の同期実行を保ったまま警告を抑制できる方法があれば適用する。
  - Vite の仕様上回避が難しい場合は、想定通りの挙動である旨を `vite.config.ts` のコメント等で明確化する。

## 完了条件

- `theme-init.js` 警告に対する方針（警告の解消、または意図的な挙動としての明記）が反映されていること。
- 本番ビルド（`dist/index.html`）でテーマ初期化の同期読み込みと CSP `script-src 'self'` が維持されていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
