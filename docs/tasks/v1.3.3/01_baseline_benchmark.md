# Task 01: 現状ベースラインベンチマークの取得と基準値記録

## 目的

`src/App.tsx` の責務分割（Task 02〜04）に伴う性能変化や描画もたつきの有無を客観的に比較できるよう、分割着手前（`v1.3.2` 時点）のユニットベンチマークおよび E2E ベンチマークを一通り取得し、基準値として記録する。

## 要件・仕様

- **2,500 件データセットケースの追加**
  - ユニットベンチマーク（`src/bench/fixtures.ts` の `BENCHMARK_SCALES`）の `2000` を `2500` へ入れ替える（`[500, 1000, 2000]` → `[500, 1000, 2500]`）。
  - E2E ベンチマーク（`e2e-bench/seed.ts` の `DatasetScale` および `e2e-bench/benchmark.spec.ts` の `SCALES`）へ `2500` を追加する（既存の `[500, 1000]` → `[500, 1000, 2500]`、`seed.ts` のシード値分岐も 2500 件向けに整理する）。
  - ベンチマークデータセット・スクリプト以外のアプリケーションコード（`src/` の本体ロジック）は変更しない。
- **ベンチマークの実行**
  - `npm run bench:unit`（`vitest bench --run`: `masonryLayout.bench.ts`, `chain.bench.ts`, `facet.bench.ts`、500 / 1,000 / 2,500 件）を実行し、各ベンチマークの ops/sec・平均時間・p99 等の結果を取得する。
  - `npm run bench:e2e`（`vite build && playwright test --config=playwright.bench.config.ts`: `e2e-bench/benchmark.spec.ts`、全プロジェクト `blink` / `webkit` / `gecko`、500 / 1,000 / 2,500 件データセット）を実行し、計測結果を取得する。
  - `chromium` 詳細メトリクス（`jsHeapUsedMB`, `layoutDurationMs`, `scriptDurationMs`, `nodes`, `longTaskCount`, `longTaskTotalMs`）は `e2e-bench/benchmark.spec.ts` の仕様上 `blink` プロジェクトのみで取得されるため、他プロジェクトで未取得であってもそのまま基準値として扱う。
- **基準値の記録**
  - 取得した計測結果のサマリおよび実行環境条件（Node バージョン・OS・実行プロジェクト）を本ドキュメント末尾の「ベースライン計測結果」セクションへ追記してコミットし、Task 02〜04 実装後の比較対象として参照できるようにする。

## 完了条件

- `npm run bench:unit` および `npm run bench:e2e` が正常終了し、計測値が取得できていること。
- 取得した計測結果が本ドキュメント内の「ベースライン計測結果」セクションに記録されていること。

## ベースライン計測結果

> [!NOTE]
> Task 01 実施時に計測環境・日時・`npm run bench:unit` / `npm run bench:e2e` の結果をここに記録する。
