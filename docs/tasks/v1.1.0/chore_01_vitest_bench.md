# Chore 01: `vitest bench` による純粋 TypeScript 層の計算性能ベンチマーク追加

> [!NOTE]
> 実ブラウザ上の DOM 描画・UI ランタイム性能計測については [Phase 31 Task 01](../v0/phase31/01_e2e_performance_benchmark.md) で扱う。本タスクは UI ランタイム非依存の純粋 TypeScript 層を対象とする。

## 目的

Vitest 標準の `vitest bench` を導入し、大量ノート・多数タグ条件下における純粋 TypeScript 層の主要ホットパス（フィルタ・ファセット集計、連結構築・ソート、メイソンリー列配分）の計算負荷を定点観測できる基盤と初期ベースラインを整備する。

## 要件・仕様

- **実行コマンド・通常テストとの分離**
  - `package.json` に `"bench:unit": "vitest bench --run"` を追加し、既存の `"bench:e2e"` と対比可能な形で通常単体テスト（`npm test`）から分離して実行できるようにする。
- **ファイル配置と対象モジュール**
  - 既存の `*.test.ts` と同じコロケーション配置（対象モジュールと同階層、かつ `tsconfig.app.json` の型チェック対象内）で以下を作成する。
    - [facet.ts](../../../src/domain/facet.ts) → `src/domain/facet.bench.ts`（`filterNotes`、`extractTagFacets` 等）
    - [chain.ts](../../../src/domain/chain.ts) → `src/domain/chain.bench.ts`（`buildNoteChains`、`splitAndSortNoteChains` 等）
    - [masonryLayout.ts](../../../src/components/masonry/masonryLayout.ts) → `src/components/masonry/masonryLayout.bench.ts`（`distributeChainsToColumns` 等）
- **ベンチマークデータ生成とスケール**
  - [e2e-bench/seed.ts](../../../e2e-bench/seed.ts) には手を加えず、`src/` 配下に純粋 TypeScript 層向けの軽量な固定シードデータ生成ヘルパ（`Note[]` / `Tag[]` を直接生成）を別途用意する。
  - 件数スケールは `500` 件、`1,000` 件、`2,000` 件の 3 パターンで計測する。
- **計測結果の記録**
  - ベンチマーク結果の記録先として `docs/benchmarks.md` を新規作成し、`bench:unit` の初期ベースライン実測値を記録する（既存の E2E ベースラインも同ファイルへ参照・集約する）。

## 完了条件

- `npm run bench:unit` がエラーなく完了し、`500` / `1,000` / `2,000` 件の各ベンチマーク結果が出力されること。
- `docs/benchmarks.md` が作成され、初期ベースライン実測値が記録されていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
