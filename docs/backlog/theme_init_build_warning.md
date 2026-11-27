# 本番ビルド時の `theme-init.js` 警告の整理

## 概要
`npm run build` 実行時に Vite が出力する `index.html` 内の `./theme-init.js` に関する警告について、仕様維持を前提に解消または扱いの明確化を行う。

## 現状と課題
- `index.html` で `<script src="./theme-init.js"></script>` により `public/theme-init.js` を同期読み込みしている（初期描画時のテーマちらつき防止および CSP `script-src 'self'` 準拠のため）。
- `vite build` 実行時に `<script src="./theme-init.js"> in "/index.html" can't be bundled without type="module" attribute` という警告が毎回出力される。

## 対応方針
- `public/theme-init.js` を意図的に外部静的アセットとして配信し CSP `script-src 'self'` を満たす前提を崩さずに、Vite の警告を抑制できる構成（ビルド時タグ注入など）が可能か検討・適用する。
- Vite の仕様上回避コストが高い場合は、想定通りの挙動である旨をビルド設定またはドキュメントへ明記する。
