# Task 01: Vitest のメジャーアップデート（v3 → v5 系）

## 目的

`package.json` の `vitest`（現在 `^3.1.3`）をメジャーアップデート（`vitest@5.x` 系）し、推移的依存に含まれる既知の脆弱性を解消するとともにテスト基盤を最新化する。

## 要件・仕様

- **対象パッケージとマイグレーション確認**
  - [package.json](../../../../package.json) の `vitest`（現在 `^3.1.3`）について、v3 → v4 → v5 の破壊的変更（設定・モック API・`fake-indexeddb` との相性・要求 `vite` / Node.js バージョン等）を洗い出す。
  - 脆弱性レポート対象である推移的依存（`tinypool <=2.1.1`、`@vitest/mocker <=4.1.11`）が解消される `vitest@5.1.2` 以上へ更新し、必要に応じて `vite` や関連 `devDependencies` も互換バージョンへ更新する。
- **設定・テストコードの追従**
  - 破壊的変更に伴う設定ファイル（`vite.config.ts` 等）や既存単体テスト（`src/**/*.test.ts`）の修正を行う。

## 完了条件

- `vitest` が `5.1.2` 以上に更新され、`npm audit` で既知脆弱性が 0 件になること。
- `npm test`、`npm run lint`、および `npm run build` がすべてパスすること。
