# Task 03: `typescript` のメジャーバージョン更新（5.8.x → 6.0.x）

## 目的

開発依存である `typescript` を `5.8.x` 系から橋渡しバージョンの `6.0.x` 系へ更新し、将来の `typescript` 7.x 移行（`typescript-eslint` 対応後）に向けた厳格化・設定整合を先行して済ませる。

> [!NOTE]
> `typescript` 7.x は `typescript-eslint@8.77.0` が未対応（`peerDependencies.typescript: ">=4.8.4 <6.1.0"`）のため、本バージョンでは対象外とし [typescript_major_upgrade.md](../../backlog/pending/typescript_major_upgrade.md) で追跡する。

## 要件・仕様

- **パッケージ更新**
  - `package.json` の `devDependencies.typescript` を `~6.0.3` へ更新する。
- **設定・コード追従**
  - TypeScript 6.0 の既定値変更・厳格化（`strict: true` / `types: []` / ES5・レガシー解決の廃止 等）に対して、`tsconfig.app.json`・`tsconfig.node.json` および `src/`・`scripts/`・`e2e/` に型エラーや警告が発生しないことを確認し、必要に応じて修正する。
  - `typescript-eslint` との peer dependency 解決（`ERESOLVE` なし）および `npm run lint` の正常動作を確認する。

## 完了条件

- `typescript` が `6.0.x` 系へ更新され、peer dependency 警告・エラーがないこと。
- `npm run format:check`・`npm test`・`npm run lint`・`npm run build` がパスすること。
