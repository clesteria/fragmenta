# Task 01: 安全な npm 依存パッケージ更新と `minimatch` 脆弱性解消

## 目的

`v1.9.0` の `version-close` 時点の `npm audit` / `npm outdated` で確認された、破壊的変更を伴わずに更新可能なパッケージおよび `minimatch` の脆弱性を解消する。

> [!NOTE]
> `eslint-plugin-solid` 経由の `parse5` 脆弱性は [parse5_dev_dependency_vulnerability.md](../../backlog/pending/parse5_dev_dependency_vulnerability.md)、`typescript` 7.x へのメジャー更新は [typescript_major_upgrade.md](../../backlog/pending/typescript_major_upgrade.md) で保留管理しており、本タスクの対象外とする。

## 要件・仕様

- **`minimatch` 脆弱性解消（moderate 1 件）**
  - `devDependencies` の `eslint@10.17.0` / `@eslint/config-array@0.23.7` / `@typescript-eslint/typescript-estree@8.77.0` 経由の `minimatch@11.0.10` に報告されている `GHSA-p9q2-3w37-w9wr` を、非破壊の `npm audit fix` で安全なバージョンへ更新する（`npm audit --omit=dev` は 0 件）。
- **マイナー更新**
  - `typescript-eslint` を `8.77.0` → `8.79.0` へ更新する（`peerDependencies.typescript` は `>=4.8.4 <6.1.0` のまま）。
  - `@lucide/solid` を `1.96.0` → `1.97.0` へ更新する（ランタイム依存、`peerDependencies` は `solid-js: ^2.0.0-rc.0` のまま）。
  - 対象ファイル: `package.json`、`package-lock.json`。

## 完了条件

- `npm audit --omit=dev` が 0 件であり、`minimatch` の `GHSA-p9q2-3w37-w9wr` が解消されていること。
- `typescript-eslint` が `8.79.0`、`@lucide/solid` が `1.97.0` に更新されていること。
- `npm run format:check`・`npm run lint`・`npm test`・`npm run build` がパスすること。
- `npx playwright test --project=blink` がパスすること。
