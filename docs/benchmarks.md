# Benchmarks

本プロジェクトの計算性能（純粋 TypeScript 層）および実ブラウザ描画性能（E2E）の定点観測用ベースライン結果をまとめる。

---

## 1. 純粋 TypeScript 層ベンチマーク（`npm run bench:unit`）

UI ランタイム非依存の計算ホットパスを `vitest bench` で計測する。

- **測定日時**: 2026-12-12 19:18 JST
- **測定環境**: macOS（`darwin arm64`）、Node.js `v24.24.0`、Vitest `v5.1.2`
- **実行方法**: `npm run bench:unit`（`vitest bench --run`）
- **データセット**: [src/bench/fixtures.ts](../src/bench/fixtures.ts) の固定シード生成データ（`500` / `1,000` / `2,000` 件）

### 計測結果一覧

| モジュール                                                     | 計測対象                                              |  件数 | ops/sec (`hz`) | mean (ms) | p99 (ms) |    rme |
| -------------------------------------------------------------- | ----------------------------------------------------- | ----: | -------------: | --------: | -------: | -----: |
| [facet.ts](../src/domain/facet.ts)                             | `filterNotes` (tag + exclude + search)                |   500 |       9,092.66 |    0.1134 |   0.2332 | ±0.59% |
| [facet.ts](../src/domain/facet.ts)                             | `filterNotes` (tag + exclude + search)                | 1,000 |       4,294.55 |    0.2486 |   0.6020 | ±2.42% |
| [facet.ts](../src/domain/facet.ts)                             | `filterNotes` (tag + exclude + search)                | 2,000 |       2,219.19 |    0.4571 |   0.7461 | ±0.59% |
| [facet.ts](../src/domain/facet.ts)                             | `extractTagFacets` (full dataset)                     |   500 |      13,983.79 |    0.0724 |   0.1129 | ±0.26% |
| [facet.ts](../src/domain/facet.ts)                             | `extractTagFacets` (full dataset)                     | 1,000 |       6,655.24 |    0.1512 |   0.2350 | ±0.23% |
| [facet.ts](../src/domain/facet.ts)                             | `extractTagFacets` (full dataset)                     | 2,000 |       3,181.17 |    0.3169 |   0.4603 | ±0.36% |
| [chain.ts](../src/domain/chain.ts)                             | `buildNoteChains`                                     |   500 |       1,141.54 |    0.8817 |   1.1809 | ±0.54% |
| [chain.ts](../src/domain/chain.ts)                             | `buildNoteChains`                                     | 1,000 |         526.08 |    1.9184 |   2.6777 | ±0.93% |
| [chain.ts](../src/domain/chain.ts)                             | `buildNoteChains`                                     | 2,000 |         273.14 |    3.6698 |   4.1539 | ±0.59% |
| [chain.ts](../src/domain/chain.ts)                             | `splitAndSortNoteChains` (bundled)                    |   500 |         931.39 |    1.0863 |   1.7049 | ±0.84% |
| [chain.ts](../src/domain/chain.ts)                             | `splitAndSortNoteChains` (bundled)                    | 1,000 |         465.79 |    2.1528 |   2.5679 | ±0.50% |
| [chain.ts](../src/domain/chain.ts)                             | `splitAndSortNoteChains` (bundled)                    | 2,000 |         231.88 |    4.3347 |   5.3539 | ±0.97% |
| [masonryLayout.ts](../src/components/masonry/masonryLayout.ts) | `distributeChainsToColumns` (4 columns, 352 chains)   |   500 |      52,015.77 |    0.0196 |   0.0315 | ±0.24% |
| [masonryLayout.ts](../src/components/masonry/masonryLayout.ts) | `distributeChainsToColumns` (4 columns, 692 chains)   | 1,000 |      25,331.95 |    0.0400 |   0.0600 | ±0.24% |
| [masonryLayout.ts](../src/components/masonry/masonryLayout.ts) | `distributeChainsToColumns` (4 columns, 1,400 chains) | 2,000 |      10,584.41 |    0.0952 |   0.1350 | ±0.23% |

- **観察メモ**: 各処理ともノート件数に対して概ね線形（O(N)〜O(N log N)）にスケーリングしており、2,000 件規模でも最も負荷の高い `splitAndSortNoteChains` の平均レイテンシは約 4.33 ms に収まっている。

---

## 2. 実ブラウザ E2E ベンチマーク（`npm run bench:e2e`）

Playwright による大量ノート描画・操作性能のベースライン計測。詳細は [Phase 31 Task 01](./tasks/v0/phase31/01_e2e_performance_benchmark.md) を参照。

- **測定日時**: 2026-12-07 08:06 JST（現行 React 19.1.0 時点）
- **測定環境**: macOS（Darwin 25.6.0 arm64）、Node.js `v24.15.0`、Playwright（`@playwright/test ^1.65.2`）
- **実行方法**: `npm run bench:e2e`（`--workers=1` 直列実行、ウォームアップ 1 回 ＋ 本計測 5 回の中央値）

### 3 ブラウザ共通レイテンシ中央値（ms）

| ブラウザ |  件数 | 初期表示 | 高頻度タグ適用 | 高頻度解除 | 低頻度タグ適用 | 低頻度解除 | デッキ適用 | デッキ解除 | 1件編集＋ピン留め |
| -------- | ----: | -------: | -------------: | ---------: | -------------: | ---------: | ---------: | ---------: | ----------------: |
| `blink`  |   500 |    91.23 |          83.38 |      81.97 |          65.48 |      83.52 |      65.54 |      66.71 |             89.22 |
| `blink`  | 1,000 |   107.44 |          83.95 |      99.94 |          64.99 |      84.55 |      82.95 |      99.89 |             70.74 |
| `webkit` |   500 |   118.49 |          99.82 |      83.15 |          80.97 |      92.87 |      97.30 |      88.29 |             78.89 |
| `webkit` | 1,000 |   130.08 |          92.36 |     105.61 |          67.25 |      94.57 |      97.34 |     106.98 |             86.45 |
| `gecko`  |   500 |   142.68 |         131.02 |     131.89 |         112.50 |      99.70 |     117.73 |     130.43 |            131.15 |
| `gecko`  | 1,000 |   156.28 |         145.39 |     166.69 |         130.24 |     117.15 |     147.99 |     154.86 |            147.13 |

### Chromium（`blink`）固有メトリクス中央値

|  件数 | JSHeapUsed (MB) | LayoutDuration (ms) | ScriptDuration (ms) | DOM Nodes | Long Tasks (回 / 合計 ms) |
| ----: | --------------: | ------------------: | ------------------: | --------: | ------------------------: |
|   500 |           47.52 |               20.11 |               81.98 |     9,096 |                  0 / 0.00 |
| 1,000 |           47.99 |               24.02 |              110.18 |    12,437 |                  0 / 0.00 |
