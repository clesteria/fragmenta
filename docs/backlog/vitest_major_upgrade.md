# Vitest のメジャーアップデート（v3 → v5 系）

> [!NOTE]
> 定期監査の CI 自動化については [dependency_security_audit.md](./rejected/dependency_security_audit.md) を参照（本項目は具体的な `devDependencies` 更新タスクとして管理する）。

## 概要

`package.json` の `vitest`（現在 `^3.1.3`）をメジャーアップデート（`vitest@5.x` 系）し、推移的依存に含まれる既知の脆弱性を解消するとともにテスト基盤を最新化する。

## 現状と課題

- [package.json](../../package.json) では `"vitest": "^3.1.3"` および `"vite": "^6.3.5"` を利用している。
- `npm audit` により、`vitest` の推移的依存である以下の既知脆弱性が報告されている（`npm audit --omit=dev` は 0 件であり、本番ビルド成果物 `dist/` には含まれない）。
  - `tinypool <=2.1.1`（critical: `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`）
  - `@vitest/mocker <=4.1.11`（moderate: `GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8`）
- 修正には `vitest@5.1.2` 以上への更新が必要だが、`npm audit fix --force` では 2 メジャーバージョン飛び（v3 → v5）となるため、設定や API の破壊的変更・`vite` との互換性確認なしに自動適用するのはリスクが高い。

## 対応方針

- `vitest` の v3 → v4 → v5 マイグレーションガイドを確認し、破壊的変更（設定・モック API・`fake-indexeddb` との相性・要求 `vite` / Node.js バージョン等）を洗い出す。
- 必要に応じて `vite` や関連 `devDependencies` も合わせて互換バージョンへ更新する。
- 更新後に `npm test`・`npm run lint`・`npm run build`・`npm audit` がすべて問題なくパスすることを確認する。
