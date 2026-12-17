# 分岐カバレッジ計測の導入

- **想定区分（目安）**: OTHER

## 概要

Vitest のカバレッジ機能（`@vitest/coverage-v8` 等）を導入し、純粋ロジック層を中心に行カバレッジだけでなく分岐カバレッジ（Branch Coverage）を可視化・点検できる環境を整備する。

## 現状と課題

- `package.json` にカバレッジプロバイダ（`@vitest/coverage-v8` 等）や計測用スクリプトが存在せず、`vite.config.ts` の `test` 設定にも `coverage` セクションがない。
- `.github/workflows/ci.yml` でも `npm test` のみ実行しており、既存の単体テストが `if / else`・フォールバック・エラーハンドリング等の分岐をどこまで網羅しているかを定量的に確認する手段がない。

## 対応方針

- `@vitest/coverage-v8` を導入し、`package.json` に `test:coverage` 等の計測用スクリプトを追加する。
- 計測対象をまずは純粋な TypeScript ロジック層（`src/domain/`, `src/byos/`, `src/repositories/`, `src/storage/` 等）に絞り、UI 層への過剰なテスト強要を避ける。
- レポートの運用方法（ローカルでの定期確認、または CI での閾値チェック・対象範囲の妥当性）を検討し、費用対効果を見極める。
