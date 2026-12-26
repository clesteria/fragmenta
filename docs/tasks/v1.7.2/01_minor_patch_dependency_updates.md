# Task 01: 依存パッケージの PATCH / MINOR 更新

## 目的

`npm outdated` で検出された `Wanted` 範囲（semver 互換範囲）の PATCH / MINOR 依存パッケージを更新し、周辺ツール・テスト基盤の保守差分を解消する。

## 要件・仕様

- **更新対象**（`solid-js`・`lucide-solid` は [Task 04](./04_solid_js_major_upgrade.md) で 2.x 系へ置き換えるため本タスクから除外する）
  - `@playwright/test`: `1.65.2` → `1.66.1`（dev）
  - `@types/node`: `26.6.6` → `26.6.12`（dev）
  - `eslint`: `10.16.0` → `10.17.0`（dev）
  - `eslint-config-prettier`: `10.1.9` → `10.2.0`（dev）
  - `typescript-eslint`: `8.74.0` → `8.77.0`（dev）
  - `globals`: `17.14.0` → `17.15.1`（dev）
  - `prettier`: `3.10.1` → `3.10.3`（dev）
  - `fake-indexeddb`: `6.2.8` → `6.2.9`（dev）
- **実施方針**
  - `npm update` 等で対象パッケージを `Wanted` 範囲の最新へ更新し、`package.json` / `package-lock.json` を揃える。
  - `@playwright/test` 更新時にブラウザバイナリの更新が必要な場合は `npx playwright install` をあわせて実施する。

## 完了条件

- 対象 8 パッケージが `Wanted` 範囲の最新バージョンへ更新されていること。
- `npm run format:check`・`npm test`・`npm run lint`・`npm run build` がパスすること。
- `npx playwright test --project=blink` がパスすること。
