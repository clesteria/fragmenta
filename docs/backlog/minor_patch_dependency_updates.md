# 依存パッケージの PATCH / MINOR 更新

- **想定区分（目安）**: OTHER

## 概要

`npm outdated` で検出された `Wanted` 範囲（semver 互換範囲）の PATCH / MINOR 依存パッケージを一括更新し、回帰がないことを検証する。

> [!NOTE]
> メジャー更新対象（`solid-js` 2.x / `typescript` 7.x / `vite` 8.x）は周辺ツールの対応確認と移行検証が必要なため、個別のバックログ（[solid_js_major_upgrade.md](./solid_js_major_upgrade.md)・[typescript_major_upgrade.md](./typescript_major_upgrade.md)・[vite_major_upgrade.md](./vite_major_upgrade.md)）へ分離している。

## 現状と課題

`v.1.7.1` の `version-close` 時に実行した `npm outdated` で、以下の `Wanted` 範囲更新が確認された（ランタイム依存・E2E・lint/formatter への影響確認を伴うため `v.1.7.1` では見送り）。

- `solid-js`: `1.9.20` → `1.9.21`（runtime）
- `lucide-solid`: `1.88.0` → `1.96.0`（runtime）
- `@playwright/test`: `1.65.2` → `1.66.1`（dev）
- `@types/node`: `26.6.6` → `26.6.12`（dev）
- `eslint`: `10.16.0` → `10.17.0`（dev）
- `eslint-config-prettier`: `10.1.9` → `10.2.0`（dev）
- `typescript-eslint`: `8.74.0` → `8.77.0`（dev）
- `globals`: `17.14.0` → `17.15.1`（dev）
- `prettier`: `3.10.1` → `3.10.3`（dev）
- `fake-indexeddb`: `6.2.8` → `6.2.9`（dev）

## 対応方針

- `npm update` 等で `Wanted` 範囲の更新のみを適用する（major バージョンは上げない）。
- `@playwright/test` 更新時にブラウザバイナリの更新が必要な場合は `npx playwright install` もあわせて実施する。
- 更新後に `npm run format:check`・`npm test`・`npm run lint`・`npm run build`・`npx playwright test --project=blink` を実行し、問題がないことを確認する。
