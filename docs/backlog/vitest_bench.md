# `vitest bench` による純粋 TypeScript 層の計算性能ベンチマーク追加

> [!NOTE]
> 実ブラウザ上の DOM 描画・UI ランタイム性能計測については [Phase 31 Task 01](../tasks/phase31/01_e2e_performance_benchmark.md) で扱う。本項目は UI ランタイム非依存の純粋 TypeScript 層を対象とする。

## 概要

Vitest 標準の `vitest bench` を導入し、[masonryLayout.ts](../../src/components/masonry/masonryLayout.ts) や [facet.ts](../../src/domain/facet.ts) などの純粋 TypeScript 層における計算負荷を定点観測できるようにする。

## 現状と課題

- 現在の `npm test`（`vitest run`）は機能正しさの単体テストのみを対象としており、大量ノート・多数タグ条件下での純粋ロジック（レイアウト座標計算、フィルタ・ファセット集計、正規化処理等）の計算量悪化を定量検知する手段がない。
- E2E による実ブラウザ描画計測とは実行時間・目的が異なるため、同じ実行枠や通常テスト実行に混ぜると開発サイクルの負荷になる。

## 対応方針

- Vitest のベンチマーク機能（`vitest bench`）を用い、計算負荷が顕在化しやすい純粋 TypeScript モジュール（[masonryLayout.ts](../../src/components/masonry/masonryLayout.ts)、[facet.ts](../../src/domain/facet.ts) 等）のマイクロベンチマークを追加する。
- `npm test` の通常単体テストとは分離した専用スクリプト（例：`npm run bench`）として切り出し、通常テストの実行時間に影響を与えない構成にする。
