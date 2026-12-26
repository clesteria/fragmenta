# Task 02: `vite` のメジャーバージョン更新（6.x → 8.x）

## 目的

開発・ビルド基盤である `vite` を `6.4.x` 系から `8.x` 系へ更新し、Rolldown ベースのビルド高速化および [Task 04](./04_solid_js_major_upgrade.md)（`solid-js` 2.x 移行）の前提条件を満たす。

## 要件・仕様

- **前提・互換性（2026-12-26 確認済み）**
  - `vite-plugin-solid@2.11.17`: `peerDependencies.vite` が `^8.0.0` を含む（Solid 1.x のまま対応）
  - `@tailwindcss/vite@4.3.5`: `peerDependencies.vite` が `^8` を含む
  - `vitest@5.1.2`: `peerDependencies.vite` が `^8.0.0` を含む
  - Node.js 要件: `^20.19.0 || >=22.12.0`（本リポジトリは `>=26`）
- **パッケージ・設定更新**
  - `package.json` の `devDependencies.vite` を `^8.4.6` へ更新する。
  - `vite.config.ts` の `build.rollupOptions` / `manualChunks` を、Vite 8（Rolldown）の `build.rolldownOptions` / `output.codeSplitting.groups` へ移行する。
  - 静的 SPA（`base: './'`）としてのビルド成果物構成（`vendor-solid`・`vendor-icons`・`modal-shared`・`THIRD-PARTY-LICENSES.txt`・CSP meta・`theme-init.js`）が維持されることを確認する。
  - `docs/design_spec.md` の `manualChunks` 記載を `codeSplitting.groups` へ同期する。
- **ビルド指標の前後比較**
  - 移行前（現行 Vite 6.x）と移行後（Vite 8.x / Rolldown）で `npm run build` の所要時間と `dist/assets/` のチャンクサイズ（gzip 含む）を記録・比較し、意図しないバンドル肥大化やチャンク統合がないことを確認する。

## 完了条件

- `vite` が `8.x` 系へ更新され、`vite.config.ts` に非推奨の `rollupOptions` / `manualChunks` 指定が残っていないこと。
- 移行前後のビルド所要時間と `dist/assets/` チャンクサイズの比較結果を確認できていること。
- `npm run format:check`・`npm test`・`npm run lint`・`npm run build` がパスすること。
- `npm run build` 後の `dist/` で `npx playwright test --project=blink` がパスし、チャンク分割と静的配信に回帰がないこと。
