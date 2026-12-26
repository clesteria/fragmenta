# Task 05: `oauthPkce.ts` / `remoteMigration.ts` の分岐カバレッジ改善

## 目的

認証・データ移行を担う [oauthPkce.ts](../../../src/byos/oauthPkce.ts) および [remoteMigration.ts](../../../src/byos/remoteMigration.ts) について、異常系・エッジケースの単体テストを拡充し回帰検知力を高める。

## 要件・仕様

- **前提・着手順序**
  - Task 01・02（`remoteMigration.ts` 修正）および Task 04（`oauthPkce.ts` のストレージ異常系統一）完了後に実施する。
- **`oauthPkce.ts` のテスト拡充**
  - `state` 不一致・`code` 欠落・`error` パラメータ応答・期限判定・トークン交換失敗・リフレッシュトークン欠落・ストレージ異常系（Task 04 で統一する挙動を含む）をテストする。
- **`remoteMigration.ts` のテスト拡充**
  - 空バンドル・既存データ破損時の上書き扱い・リモート画像の削除差分・新規/更新の `action` 切替をテストする。
- **カバレッジ基準**
  - 異常系・エッジケースの検証完了を主基準とし、数値目安は branches `75%〜80%` 前後とする。到達不能な防御的コードは無理に踏まない。

## 完了条件

- 上記異常系・エッジケースの単体テストが追加され、対象 2 ファイルの branches が目安（`75%〜80%` 前後）へ改善していること。
- `npm test` および `npm run build` がパスすること（純粋な単体テスト追加のみのため E2E 実行は不要）。
