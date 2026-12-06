# E2E による大量ノート描画・操作性能のベンチマーク追加

> [!NOTE]
> SolidJS 移行時の比較基準として利用するため、[solidjs_migration.md](./solidjs_migration.md) および [masonry_virtual_scroll.md](./pending/masonry_virtual_scroll.md) と関連する。

## 概要

Playwright E2E の仕組み上で大量ノート（500〜1,000 件規模）に対する初期表示・フィルタ切り替え・局所更新の性能を計測するベンチマークテストを追加し、現行 React 版のベースライン取得と UI 変更・ランタイム移行時の劣化検知を行えるようにする。
あわせて、純粋 TypeScript 層の計算負荷を定点観測するための `vitest bench` 導入についても検討対象に含める。

## 現状と課題

- 現在の [e2e/](../../e2e)（[playwright.config.ts](../../playwright.config.ts)）は機能正しさ・回帰検知のみを対象としており、大量ノート時の描画時間やメインスレッド負荷を定量計測する仕組みがない。
- そのため、[solidjs_migration.md](./solidjs_migration.md) や [masonry_virtual_scroll.md](./pending/masonry_virtual_scroll.md) のような大規模変更において「現行実装から劣化していないか／どれだけ改善したか」を客観比較するベースラインデータが欠けている。
- 通常の E2E テストは `fullyParallel: true` で並列実行されるため、同じ実行枠に計測を混ぜると並列負荷によって結果がばらつく。

## 対応方針

- **Playwright E2E ベンチマークの追加**:
  - テスト開始時に IndexedDB へ大量のダミーノート（500〜1,000 件等）を投入し、初期表示完了時間・フィルタ切り替え時間・1 件編集／ピン留めの DOM 反映時間を `performance.now()` + `requestAnimationFrame` 等で計測する。
  - Chromium（Blink）では `PerformanceObserver`（`longtask`）や `newCDPSession`（`Performance.getMetrics` による `JSHeapUsedSize`・`LayoutDuration`・`ScriptDuration`・`Nodes`）も併用してメモリ・レイアウト負荷を可視化する。
  - 通常 E2E と分離して `--workers=1` の直列実行（ウォームアップ＋複数回計測の中央値採用）で回せる構成にし、CI の通常パスを不安定化させない。
  - しきい値で即 fail させるのではなく、まずは現行 React 版の実測ベースラインを JSON 等で記録・比較できる形から整備する。
- **`vitest bench` による純粋ロジック計測（補足・副次施策）**:
  - E2E での実ブラウザ描画計測とは直接の目的が異なるものの、UI ランタイム移行やドメイン処理改善の過程で [masonryLayout.ts](../../src/components/masonry/masonryLayout.ts) の座標計算や [facet.ts](../../src/domain/facet.ts) のフィルタ・集計処理など、純粋 TypeScript 層の計算量悪化を防ぐ手段として Vitest 標準の `vitest bench` を併設する価値がある。
  - 導入時は `npm test` の通常実行と分離した専用スクリプト（例：`npm run bench`）として切り出し、通常テストの実行時間に影響を与えないようにする。
