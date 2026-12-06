# Task 01: E2E による大量ノート描画・操作性能のベンチマーク追加とベースライン計測

> [!NOTE]
> [Task 02](./02_solidjs_migration.md)（SolidJS 移行）の実施判断・比較基準、および [masonry_virtual_scroll.md](../../backlog/pending/masonry_virtual_scroll.md) の評価基準として利用する。

## 目的

Playwright E2E の仕組み上で大量ノート（500〜1,000 件規模）に対する初期表示・フィルタ切り替え・局所更新の性能を計測するベンチマークテストを追加し、現行 React 版のベースライン実測値を取得・記録して UI 変更やランタイム移行時の比較判断・劣化検知を行えるようにする。
あわせて、純粋 TypeScript 層の計算負荷を定点観測するための `vitest bench` 導入についても検討・整備する。

## 要件・仕様

- **Playwright E2E ベンチマークの追加**
  - 現行の [e2e/](../../../e2e)（[playwright.config.ts](../../../playwright.config.ts)）は機能正しさ・回帰検知のみを対象とし `fullyParallel: true` で並列実行されるため、ベンチマークは通常 E2E と分離して `--workers=1` の直列実行（ウォームアップ＋複数回計測の中央値採用）で実行できる構成にする。
  - テスト開始時に IndexedDB へ大量のダミーノート（500〜1,000 件等）を投入し、初期表示完了時間・フィルタ切り替え時間・1 件編集／ピン留めの DOM 反映時間を `performance.now()` + `requestAnimationFrame` 等で計測する。
  - Chromium（Blink）では `PerformanceObserver`（`longtask`）や `newCDPSession`（`Performance.getMetrics` による `JSHeapUsedSize`・`LayoutDuration`・`ScriptDuration`・`Nodes`）も併用してメモリ・レイアウト負荷を可視化する。
  - しきい値で即 fail させるのではなく、まずは現行 React 版の実測ベースラインを JSON 等で記録・比較できる形から整備する。
- **`vitest bench` による純粋ロジック計測（副次施策）**
  - [masonryLayout.ts](../../../src/components/masonry/masonryLayout.ts) の座標計算や [facet.ts](../../../src/domain/facet.ts) のフィルタ・集計処理など、純粋 TypeScript 層の計算量悪化を防ぐ手段として Vitest 標準の `vitest bench` を併設する。
  - `npm test` の通常実行とは分離した専用スクリプト（例：`npm run bench`）として切り出し、通常テストの実行時間に影響を与えないようにする。
- **現行 React 版ベースライン計測と記録**
  - ベンチマーク整備後、現行 React 版で計測を実行して結果を記録し、[Task 02](./02_solidjs_migration.md) の着手判断材料として残す。

## 完了条件

- 通常 E2E と分離して実行可能な Playwright 性能ベンチマーク（および必要に応じて `npm run bench`）が整備されていること。
- 現行 React 版の大量ノートベンチマーク計測が実行され、比較用のベースライン結果が記録されていること。
- 既存の `e2e/` テスト、`npm test`、および `npm run build` がパスすること。
