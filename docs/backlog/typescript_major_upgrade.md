# `typescript` のメジャーバージョン更新（5.8.x → 7.x）

- **想定区分（目安）**: OTHER

## 概要

開発依存である `typescript` を `5.8.x` 系から `7.x` 系（確認時点最新: `7.1.2`）へ更新する。

## 現状と課題

- `package.json` の `devDependencies` に `typescript: ~5.8.3` が固定されており、確認時点の `npm outdated` で `Latest: 7.1.2` となっている。
- メジャー更新であるため、型チェックの厳格化・`tsconfig*.json` オプションの非推奨／削除・`tsc -b` の挙動変化の可能性がある。
- `typescript-eslint` や `eslint`、`vite-plugin-solid`、`vitest` などの周辺ツールが対象バージョンに対応している必要がある。

## 対応方針

- `typescript-eslint`・`eslint`・`vite-plugin-solid`・`vitest` の `typescript` 7.x 対応状況を確認してから着手する。
- `package.json` のバージョン指定と `tsconfig*.json` を必要に応じて更新し、発生した型エラー・Lint エラーを解消する。
- 更新後に `npm run format:check`・`npm test`・`npm run lint`・`npm run build` を実行して互換性を検証する。
