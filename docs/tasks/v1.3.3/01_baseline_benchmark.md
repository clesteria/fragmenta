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

- **計測日時**: 2026-12-19
- **計測環境**: macOS 26.7.3 (BuildVersion: 25G342) / Node.js `v26.15.1`
- **実行ブランチ**: `v.1.3.3`（`b0cf676` + Task 01 ベンチマーク 2,500 件対応および `e2e-bench/benchmark.spec.ts` の現行英語 UI セレクタ追従修正）
- **E2E 条件**: `warmup=1`, `runs=5`（各指標は中央値。`chromium` 詳細メトリクスは `blink` のみ取得）

### ユニットベンチマーク (`npm run bench:unit`)

| スイート / ケース                                      | スケール                 | hz (ops/sec) | mean (ms) | p99 (ms) | rme    | samples |
| ------------------------------------------------------ | ------------------------ | -----------: | --------: | -------: | ------ | ------: |
| `facet` / `filterNotes`                                | 500 notes                |     8,188.35 |    0.1269 |   0.2782 | ±0.66% |   7,881 |
| `facet` / `filterNotes`                                | 1000 notes               |     3,662.37 |    0.2807 |   0.5194 | ±0.91% |   3,563 |
| `facet` / `filterNotes`                                | 2500 notes               |     1,383.83 |    0.7387 |   1.2876 | ±1.17% |   1,354 |
| `facet` / `extractTagFacets`                           | 500 notes                |    17,809.57 |    0.0616 |   0.1996 | ±2.88% |  16,240 |
| `facet` / `extractTagFacets`                           | 1000 notes               |     7,230.21 |    0.1674 |   0.6248 | ±4.79% |   5,975 |
| `facet` / `extractTagFacets`                           | 2500 notes               |     3,415.44 |    0.2947 |   0.4420 | ±0.35% |   3,393 |
| `chain` / `buildNoteChains`                            | 500 notes                |     1,108.93 |    0.9257 |   1.8041 | ±1.32% |   1,081 |
| `chain` / `buildNoteChains`                            | 1000 notes               |       575.83 |    1.7480 |   2.3073 | ±0.73% |     573 |
| `chain` / `buildNoteChains`                            | 2500 notes               |       206.41 |    4.8657 |   6.0135 | ±0.95% |     206 |
| `chain` / `splitAndSortNoteChains`                     | 500 notes                |     1,011.96 |    0.9916 |   1.2326 | ±0.42% |   1,009 |
| `chain` / `splitAndSortNoteChains`                     | 1000 notes               |       489.55 |    2.1545 |   3.2962 | ±7.72% |     465 |
| `chain` / `splitAndSortNoteChains`                     | 2500 notes               |       164.91 |    6.2775 |  12.6870 | ±3.82% |     160 |
| `masonryLayout` / `distributeChainsToColumns` (4 cols) | 500 notes (352 chains)   |    54,242.61 |    0.0198 |   0.0741 | ±0.52% |  50,409 |
| `masonryLayout` / `distributeChainsToColumns` (4 cols) | 1000 notes (692 chains)  |    28,302.89 |    0.0374 |   0.1252 | ±0.54% |  26,740 |
| `masonryLayout` / `distributeChainsToColumns` (4 cols) | 2500 notes (1762 chains) |     7,974.55 |    0.1366 |   0.4492 | ±1.22% |   7,319 |

### E2E ベンチマーク (`npm run bench:e2e`) — 操作時間中央値 (ms)

| Project  | Scale | initialLoadMs | filterHighTagMs | filterClearAfterHighMs | filterLowTagMs | filterClearAfterLowMs | filterDeckMs | filterClearAfterDeckMs | editAndPinMs |
| -------- | ----: | ------------: | --------------: | ---------------------: | -------------: | --------------------: | -----------: | ---------------------: | -----------: |
| `blink`  |   500 |        108.68 |           82.43 |                  99.91 |          65.81 |                100.11 |        82.84 |                 100.11 |       154.53 |
| `blink`  |  1000 |        123.68 |           98.99 |                 116.75 |          81.51 |                117.06 |        82.88 |                 118.11 |       189.71 |
| `blink`  |  2500 |        176.67 |          116.18 |                 200.28 |          98.78 |                168.50 |       116.90 |                 216.06 |       277.47 |
| `webkit` |   500 |        119.66 |           85.07 |                 106.92 |          81.73 |                116.51 |        83.13 |                 102.07 |       163.33 |
| `webkit` |  1000 |        135.64 |          100.33 |                 151.05 |          81.83 |                148.96 |        89.58 |                 144.51 |       194.11 |
| `webkit` |  2500 |        230.23 |          158.53 |                 245.38 |          97.76 |                200.73 |       153.43 |                 228.69 |       297.88 |
| `gecko`  |   500 |        159.26 |          131.29 |                 172.46 |         113.75 |                133.49 |       114.89 |                 166.68 |       291.66 |
| `gecko`  |  1000 |        180.72 |          148.39 |                 200.34 |         130.80 |                166.83 |       147.49 |                 201.65 |       341.67 |
| `gecko`  |  2500 |        256.43 |          297.00 |                 316.79 |         199.49 |                282.55 |       231.41 |                 344.73 |       507.53 |

### E2E ベンチマーク (`blink` 詳細メトリクス中央値)

| Scale | jsHeapUsedMB | layoutDurationMs | scriptDurationMs |  nodes | longTaskCount | longTaskTotalMs |
| ----: | -----------: | ---------------: | ---------------: | -----: | ------------: | --------------: |
|   500 |        31.59 |            44.59 |           117.80 |  7,228 |             0 |               0 |
|  1000 |        57.06 |            50.02 |           174.65 | 10,274 |             2 |             108 |
|  2500 |       135.03 |            67.34 |           361.34 | 45,344 |             6 |             506 |

### 比較・監視時の注意点（Task 02〜04 向け）

- **重点監視項目（`blink` 1,000 / 2,500 件）**: 1,000 件で `longTaskCount = 2`（`108 ms`）・`jsHeapUsedMB = 57.06 MB`、2,500 件で `nodes = 45,344`・`longTaskCount = 6`（`506 ms`）・`jsHeapUsedMB = 135.03 MB` が計測されている。Task 02〜04 の実装後比較では、特に 1,000 / 2,500 件における `longTaskCount` / `longTaskTotalMs`、`scriptDurationMs`、`nodes`、`jsHeapUsedMB` に悪化がないかを重点確認すること。
