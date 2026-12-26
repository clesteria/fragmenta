# `typescript` のメジャーバージョン更新（6.x → 7.x）

## 概要

開発依存である `typescript` を `6.0.x` 系（`v1.7.2` で先行移行予定）から Go 製ネイティブコンパイラである `7.x` 系（確認時点最新: `7.1.2`）へ更新し、型チェック（`tsc -b`）の高速化と保守継続を図る。

## 検討メモ・課題

- **保留理由（2026-12-26 確認時点）**:
  - `typescript-eslint@8.77.0`（最新安定版）の `peerDependencies.typescript` が `>=4.8.4 <6.1.0` であり、`typescript` 7.x に未対応。
  - `typescript` 7.0 で従来の JS Compiler API が廃止され、7.1 で新 API が追加されたものの、`typescript-eslint` 側の正式対応がまだ揃っていない。
  - `@typescript/typescript6` との side-by-side 併用による回避策もあるが、依存・Lint 構成が複雑化するため見送り、`v1.7.2` では橋渡しとして `typescript@6.0.3` へ更新する方針とした。
  - 本リポジトリの `tsconfig.app.json` / `tsconfig.node.json` には `baseUrl` や旧 `target` / `moduleResolution` はなく、設定削除による直接の障害は見当たらない。
- **再検討の条件**:
  - `typescript-eslint` の安定版が `typescript` 7.x に正式対応したタイミング。
  - 更新後に `npm run format:check`・`npm test`・`npm run lint`・`npm run build` の通過を確認する。
