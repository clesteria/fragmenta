# `solid-js` のメジャーバージョン更新（1.x → 2.x）

- **想定区分（目安）**: OTHER

## 概要

ランタイム依存である `solid-js` を `1.9.x` 系から `2.x` 系（確認時点最新: `2.0.6`）へ更新する。

## 現状と課題

- `package.json` の `dependencies` に `solid-js: ^1.9.20` が指定されており、確認時点の `npm outdated` で `Latest: 2.0.6` となっている。
- メジャー更新であるため、リアクティビティ API・型定義・`createStore` / `reconcile` などの挙動変更有無を確認する必要がある。
- 関連プラグイン（`vite-plugin-solid`, `eslint-plugin-solid`）の `solid-js` 2.x 対応状況に依存する。

## 対応方針

- `vite-plugin-solid`・`eslint-plugin-solid` および `lucide-solid` が `solid-js` 2.x に対応していることを確認してから着手する。
- 破壊的変更（移行ガイド）を洗い出し、ストア・コンポーネント・単体テストの追従を行う。
- 更新後に `npm run format:check`・`npm test`・`npm run lint`・`npm run build`・`npx playwright test --project=blink` をすべて実行し、描画・状態更新の回帰がないことを検証する。
