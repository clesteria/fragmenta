# Task 01: CI への Playwright E2E テスト組み込み

## 目的

GitHub Actions の CI ワークフロー（`.github/workflows/ci.yml`）に Playwright による E2E テストを追加し、`main` push 時および `prod` ブランチへの自動反映前に UI 結合・実ブラウザ動作のリグレッションを検知できるようにする。

## 要件・仕様

- **実行対象ブラウザの選定（`blink` のみ）**
  - `.github/workflows/ci.yml` の `test-and-build` ジョブ内、`npm run build` の後・`Push main to prod` の前に `npx playwright test --project=blink`（Chromium のみ）を実行するステップを追加する。
  - `webkit` / `gecko` を含む全 3 ブラウザの検証はリリース前のローカル実行（`npm run test:e2e`）で担保する。
  - 将来的に 3 ブラウザ実行へ拡張する場合も、`playwright.config.ts` の `workers` 調整およびコマンドオプション切り替えのみで対応できる構成を維持する。
- **キャッシュとトリガー最適化**
  - 既存の `steps.changes.outputs.run_build == 'true'` 条件を引き継ぎ、`docs/*` や `*.md` のみの変更時は E2E もスキップする。
  - CI 上の Playwright `workers` は安定性を優先して `1` を維持する。
  - `actions/cache` を用いて Playwright ブラウザバイナリ（`~/.cache/ms-playwright`）をキャッシュし、`npx playwright install --with-deps chromium`（キャッシュヒット時は OS 依存ライブラリ導入のみ）を実行する。
  - E2E テスト失敗時は、`if: failure()` 条件で `actions/upload-artifact` により `playwright-report` / `test-results` を保存する（`retention-days: 3`）。
  - E2E テスト失敗時は `Push main to prod` ステップが実行されないことを担保する。

## 完了条件

- `.github/workflows/ci.yml` に Playwright（`--project=blink`）実行ステップが組み込まれていること。
- ドキュメントのみの変更時に E2E がスキップされ、コード変更時の失敗で `prod` への push がブロックされる構成になっていること。
- `npm test`、`npm run build`、および `npx playwright test --project=blink` がパスすること。
