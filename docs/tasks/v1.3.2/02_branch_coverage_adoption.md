# Task 02: 分岐カバレッジ計測の導入

## 目的

Vitest のカバレッジ機能（`@vitest/coverage-v8` 等）を導入し、純粋ロジック層を中心に行カバレッジだけでなく分岐カバレッジ（Branch Coverage）を可視化・点検できる環境を整備する。

## 要件・仕様

- **カバレッジプロバイダとスクリプトの整備**
  - `package.json` に `@vitest/coverage-v8`（使用中の Vitest バージョンに適合する版）を追加し、`test:coverage` 等の計測用スクリプトを定義する。
  - `vite.config.ts` の `test` セクションに `coverage` 設定を追加する。
- **対象範囲と除外方針の設計**
  - 計測対象はまず純粋な TypeScript ロジック層（`src/domain/`, `src/byos/`, `src/repositories/`, `src/storage/` 等）に絞り、UI コンポーネント層への過剰なテスト強要を避ける。
  - テストファイル・ベンチマークファイル・型定義・エントリーポイント等の適切な除外設定（`exclude`）を行う。
- **運用方針の確認**
  - ローカルでの定期確認用スクリプト整備を基本とし、CI（`.github/workflows/ci.yml`）への組み込みや閾値チェックの要否は実測実行時間と費用対効果を見て判断する（必要なテスト関連ドキュメントも整える）。

## 完了条件

- `npm run test:coverage`（または定義したカバレッジコマンド）で純粋ロジック層の分岐カバレッジレポートが出力されること。
- `npm test` および `npm run build` がパスすること。
