# `vite` のメジャーバージョン更新（6.x → 8.x）

- **想定区分（目安）**: OTHER

## 概要

開発依存である `vite` を `6.x` 系から `8.x` 系（確認時点最新: `8.4.6`）へ更新する。

## 現状と課題

- `package.json` の `devDependencies` に `vite: ^6.4.6` が指定されており、確認時点の `npm outdated` で `Latest: 8.4.6` となっている。
- メジャー更新であるため、`vite.config.ts` の設定仕様・バンドル出力（チャンク分割・`base: './'`・CSP 影響等）・開発/プレビューサーバー挙動の変化が懸念される。
- `vite-plugin-solid`・`@tailwindcss/vite`・`vitest` の `vite` 8.x 対応状況に依存する。

## 対応方針

- `vite-plugin-solid`・`@tailwindcss/vite`・`vitest` の `vite` 8.x 対応状況を確認してから着手する。
- 移行ガイドに沿って `vite.config.ts` やスクリプトを見直し、静的 SPA（`base: './'`）としてのビルド成果物構成・チャンク分割が維持されることを確認する。
- 更新後に `npm run format:check`・`npm test`・`npm run lint`・`npm run build`・`npx playwright test --project=blink` を実行し、ビルド・E2E・プレビュー配信の回帰がないことを検証する。
