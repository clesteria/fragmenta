# Task 01: E2E による大量ノート描画・操作性能のベンチマーク追加とベースライン計測

> [!NOTE]
> [Task 02](./02_solidjs_migration.md)（SolidJS 移行）の実施判断・比較基準、および [masonry_virtual_scroll.md](../../backlog/pending/masonry_virtual_scroll.md) の評価基準として利用する。
> なお、純粋 TypeScript 層のマイクロベンチマーク（`vitest bench`）は目的が異なるため、独立バックログ（[vitest_bench.md](../../backlog/vitest_bench.md)）へ切り離している。

## 目的

Playwright E2E の仕組み上で大量ノート（500 件および 1,000 件規模）に対する初期表示・フィルタ切り替え・局所更新の性能を計測するベンチマークテストを追加し、現行 React 版のベースライン実測値を取得・記録して UI 変更やランタイム移行時の比較判断・劣化検知を行えるようにする。

## 要件・仕様

- **通常 E2E との分離**
  - 現行の [playwright.config.ts](../../../playwright.config.ts)（`testDir: './e2e'`、`fullyParallel: true`）とは分離し、専用設定（例：`playwright.bench.config.ts`）・専用ディレクトリ（例：`e2e-bench/`）・専用 npm スクリプト（例：`npm run bench:e2e`）を設ける。
  - 並列負荷による計測ブレを防ぐため、`fullyParallel: false`・`--workers=1` の直列実行とする。
- **対象ブラウザと計測メトリクス**
  - 現行と同じ 3 ブラウザ（`blink` / `webkit` / `gecko`）を対象とする。
  - 3 ブラウザ共通で `performance.now()` + `requestAnimationFrame` 等による描画・操作完了時間を計測する。
  - `newCDPSession`（`Performance.getMetrics` による `JSHeapUsedSize`・`LayoutDuration`・`ScriptDuration`・`Nodes`）や `PerformanceObserver`（`longtask`）等の Chromium 固有メトリクスは `blink` のみで条件分岐して追加取得する。
- **ダミーデータセットの固定条件（固定シード）**
  - **件数パターン**: 500 件（ベース）および 1,000 件（500 件ベースの比率・構造を同割合でスケール）。
  - **本文文字数**: 50〜120 字前後。
  - **タグ**:
    - タグ総数はノート件数の 2 割（500 件時は 100 種類、1,000 件時は 200 種類）とし、使用頻度に偏り（高頻度〜低頻度の勾配）を持たせる。
    - 1 ノートあたりの付与数は 3〜7 個（6 以上が 1 割弱、5 が 1 割強、3・4 が残り約 8 割）とする。
  - **連結（`next_note_ids`）**:
    - 合計 10 件前後が N:1:N で繋がる連結グループを 500 件時最低 2 つ（1,000 件時は同割合でスケール）、3〜5 件程度が直列に繋がる連結グループを複数含める。
  - **画像**:
    - 全体の 1 割のノートに画像を設定し、実描画（`URL.createObjectURL`・デコード・`ResizeObserver` 再レイアウト）負荷を再現するため、対応するダミー画像 Blob も IndexedDB へ投入する。
- **計測シナリオと試行回数**
  - 計測対象シナリオ: (1) 初期表示完了、(2) タグ／デッキフィルタ切り替え（高頻度タグ・低頻度タグ等の再現可能な固定条件）、(3) 1 件編集またはピン留め反映の DOM 反映時間。
  - 各シナリオはウォームアップ 1 回 ＋ 本計測 5 回を実行し、中央値を採用する。
- **計測結果の記録・保存方針**
  - 実行ごとの生レポート（JSON / HTML 等）は `.gitignore` 対象とし、git 管理外とする。
  - しきい値で即 fail させるのではなく、[Task 02](./02_solidjs_migration.md) の実施判断および比較基準として参照できるよう、現行 React 版のベースライン実測サマリ（測定環境・日時・中央値）を完了記録ドキュメント等へ残す。

## 完了条件

- 通常 E2E と分離して `--workers=1` で実行可能な 3 ブラウザ対応 Playwright 性能ベンチマークが整備されていること。
- 上記固定条件（500 件／1,000 件・ダミー画像 Blob 込み）で現行 React 版のベンチマーク計測が実行され、比較用のベースライン結果サマリが記録されていること。
- 生レポート出力が git 管理外（`.gitignore` 済み）であること。
- 既存の `e2e/` テスト、`npm test`、および `npm run build` がパスすること。
