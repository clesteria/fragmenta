# Benchmarks

本プロジェクトの計算性能（純粋 TypeScript 層）および実ブラウザ描画性能（E2E）の定点観測用ベースライン結果をまとめる。

---

## 1. 純粋 TypeScript 層ベンチマーク（`npm run bench:unit`）

UI ランタイム非依存の計算ホットパスを `vitest bench` で計測する。

- **測定日時**: 2026-12-26 17:38 JST（SolidJS `2.0.6` / Vite `8.4.6` / TypeScript `6.0.3` 時点）
- **測定環境**: macOS（`darwin arm64`）、Vitest `v5.1.2`
- **実行方法**: `npm run bench:unit`（`vitest bench --run`）
- **データセット**: [src/bench/fixtures.ts](../src/bench/fixtures.ts) の固定シード生成データ（`500` / `1,000` / `2,500` 件）

### 計測結果一覧

| モジュール                                                     | 計測対象                                              |  件数 | ops/sec (`hz`) | mean (ms) | p99 (ms) |    rme |
| -------------------------------------------------------------- | ----------------------------------------------------- | ----: | -------------: | --------: | -------: | -----: |
| [facet.ts](../src/domain/facet.ts)                             | `filterNotes` (tag + exclude + search)                |   500 |       8,357.25 |    0.1221 |   0.2311 | ±0.43% |
| [facet.ts](../src/domain/facet.ts)                             | `filterNotes` (tag + exclude + search)                | 1,000 |       3,707.20 |    0.2722 |   0.3929 | ±0.36% |
| [facet.ts](../src/domain/facet.ts)                             | `filterNotes` (tag + exclude + search)                | 2,500 |       1,451.11 |    0.6945 |   0.9273 | ±0.52% |
| [facet.ts](../src/domain/facet.ts)                             | `extractTagFacets` (full dataset)                     |   500 |      18,655.10 |    0.0566 |   0.1110 | ±5.20% |
| [facet.ts](../src/domain/facet.ts)                             | `extractTagFacets` (full dataset)                     | 1,000 |       8,234.42 |    0.1228 |   0.2182 | ±0.34% |
| [facet.ts](../src/domain/facet.ts)                             | `extractTagFacets` (full dataset)                     | 2,500 |       3,377.72 |    0.2979 |   0.4359 | ±0.38% |
| [chain.ts](../src/domain/chain.ts)                             | `buildNoteChains`                                     |   500 |       1,204.99 |    0.8330 |   1.0305 | ±0.39% |
| [chain.ts](../src/domain/chain.ts)                             | `buildNoteChains`                                     | 1,000 |         534.89 |    1.9058 |   3.4947 | ±1.55% |
| [chain.ts](../src/domain/chain.ts)                             | `buildNoteChains`                                     | 2,500 |         208.82 |    4.8337 |   6.9702 | ±1.46% |
| [chain.ts](../src/domain/chain.ts)                             | `splitAndSortNoteChains` (bundled)                    |   500 |       1,047.45 |    1.0030 |   2.4314 | ±1.88% |
| [chain.ts](../src/domain/chain.ts)                             | `splitAndSortNoteChains` (bundled)                    | 1,000 |         504.10 |    2.0837 |   4.8554 | ±2.72% |
| [chain.ts](../src/domain/chain.ts)                             | `splitAndSortNoteChains` (bundled)                    | 2,500 |         193.31 |    5.2874 |   8.8175 | ±2.51% |
| [masonryLayout.ts](../src/components/masonry/masonryLayout.ts) | `distributeChainsToColumns` (4 columns, 352 chains)   |   500 |      53,764.35 |    0.0202 |   0.0735 | ±0.81% |
| [masonryLayout.ts](../src/components/masonry/masonryLayout.ts) | `distributeChainsToColumns` (4 columns, 692 chains)   | 1,000 |      27,670.71 |    0.0394 |   0.1455 | ±1.16% |
| [masonryLayout.ts](../src/components/masonry/masonryLayout.ts) | `distributeChainsToColumns` (4 columns, 1,762 chains) | 2,500 |       7,986.85 |    0.1376 |   0.4909 | ±1.40% |

- **観察メモ**: 純粋 TypeScript 層の計算ホットパスは `solid-js` 1.9.20 → 2.0.6 移行前後で誤差範囲内（同等）。

---

## 2. 実ブラウザ E2E ベンチマーク（`npm run bench:e2e -- --project=blink`）

Playwright による大量ノート描画・操作性能の計測。過去参考値（SolidJS 1.9.x 移行直後）は [v1.3.3/01_baseline_benchmark.md](./tasks/v1.3.3/01_baseline_benchmark.md) を参照。

- **測定日時**: 2026-12-26 17:39 JST（SolidJS `2.0.6` / Vite `8.4.6` / TypeScript `6.0.3` 時点）
- **測定環境**: macOS（`darwin arm64`）、Playwright（`@playwright/test ^1.66.1` / `blink`）
- **実行方法**: `npm run bench:e2e -- --project=blink`（`--workers=1` 直列実行、ウォームアップ 1 回 ＋ 本計測 5 回の中央値）

### レイテンシ中央値（ms）

| ブラウザ |  件数 | 初期表示 | 高頻度タグ適用 | 高頻度解除 | 低頻度タグ適用 | 低頻度解除 | デッキ適用 | デッキ解除 | 1件編集＋ピン留め |
| -------- | ----: | -------: | -------------: | ---------: | -------------: | ---------: | ---------: | ---------: | ----------------: |
| `blink`  |   500 |   116.40 |          81.79 |      66.75 |          65.88 |      66.91 |      66.05 |      83.60 |            465.43 |
| `blink`  | 1,000 |   119.22 |          82.11 |      83.66 |          65.12 |      83.26 |      82.56 |      83.31 |            521.54 |
| `blink`  | 2,500 |   159.21 |          98.66 |     133.42 |          98.65 |     100.17 |      99.31 |     133.12 |            629.63 |

### Chromium（`blink`）固有メトリクス中央値

|  件数 | JSHeapUsed (MB) | LayoutDuration (ms) | ScriptDuration (ms) | DOM Nodes | Long Tasks (回 / 合計 ms) |
| ----: | --------------: | ------------------: | ------------------: | --------: | ------------------------: |
|   500 |           38.06 |               26.56 |               16.37 |    10,279 |                  0 / 0.00 |
| 1,000 |           75.77 |               29.75 |               18.49 |    17,792 |                  0 / 0.00 |
| 2,500 |          149.10 |               41.49 |               29.28 |    28,603 |                 1 / 63.00 |
