# Task 01: CI の GitHub Actions を最新メジャーバージョンへ更新

## 目的

`.github/workflows/ci.yml` で使用している公式 GitHub Actions を、Node.js 20 指定の `v4` 系から 2026 年時点の最新メジャーバージョン（Node.js 24 対応・内部 ESM 化済み系）へ更新し、ランナー側の強制実行への依存を解消する。

## 要件・仕様

- **更新対象アクション（`.github/workflows/ci.yml`）**
  - `actions/checkout@v4` → `actions/checkout@v7`
  - `actions/setup-node@v4` → `actions/setup-node@v7`
  - `actions/cache@v4` → `actions/cache@v6`
  - `actions/upload-artifact@v4` → `actions/upload-artifact@v7`
- **対象外・前提条件**
  - ビルド・テスト用の Node.js バージョン指定（`.node-version`・`package.json` の `engines.node`・`actions/setup-node` の `node-version`）はいずれも `26` で揃っているため変更しない。
  - 現在のワークフローは `ubuntu-latest` 上の通常ステップのみで、`pull_request_target` / `workflow_run`・`always-auth` / `registry-url`・`archive: false`・コンテナアクション内での `git` 実行はいずれも未使用のため、主要な破壊的変更の影響は受けない想定。

## 完了条件

- `.github/workflows/ci.yml` の 4 つの公式アクションが上記の最新メジャーバージョンへ更新されていること。
- PR 上で CI（チェックアウト、キャッシュ、フォーマットチェック、lint、`npm test`、`npm run build`、Playwright E2E テスト）が正常にパスすること。
