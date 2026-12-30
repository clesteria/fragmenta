# 安全な npm 依存パッケージ更新と `minimatch` 脆弱性解消

- **想定区分（目安）**: PATCH

## 概要

`v1.9.0` の `version-close` 時点の `npm audit` / `npm outdated` で確認された、破壊的変更を伴わずに更新可能なパッケージおよび `minimatch` の脆弱性を次期更新で解消する。

> [!NOTE]
> `eslint-plugin-solid` 経由の `parse5` 脆弱性は [parse5_dev_dependency_vulnerability.md](./pending/parse5_dev_dependency_vulnerability.md)、`typescript` 7.x へのメジャー更新は [typescript_major_upgrade.md](./pending/typescript_major_upgrade.md) で保留管理しており、本項目の対象外とする。

## 現状と課題

- **`minimatch`（moderate 1 件）**: `devDependencies` の `eslint@10.17.0` / `@eslint/config-array@0.23.7` / `@typescript-eslint/typescript-estree@8.77.0` 経由の `minimatch@11.0.10` に `GHSA-p9q2-3w37-w9wr` が報告されている（`npm audit --omit=dev` は 0 件）。
- **`typescript-eslint`**: `8.77.0` → `8.79.0` のマイナー更新が公開されている（`peerDependencies.typescript` は `>=4.8.4 <6.1.0` のまま）。
- **`@lucide/solid`**: `1.96.0` → `1.97.0` のマイナー更新が公開されている（ランタイム依存、`peerDependencies` は `solid-js: ^2.0.0-rc.0` のまま）。

## 対応方針

- `npm audit fix`（非破壊）で `minimatch` を安全なバージョンへ更新する。
- `typescript-eslint` を `8.79.0` へ、`@lucide/solid` を `1.97.0` へ更新する（`package.json` / `package-lock.json`）。
- 更新後に `npm run format:check`・`npm test`・`npm run lint`・`npm run build`・`npx playwright test --project=blink`・`npm audit --omit=dev` の通過を確認する。
