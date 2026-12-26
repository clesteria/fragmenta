# Task 03: `snapshotStore.ts` / `image.ts` の分岐カバレッジ改善

## 目的

`v1.7.0` でローカル永続化の統合先となった [snapshotStore.ts](../../../src/storage/snapshotStore.ts) および軽量な [image.ts](../../../src/domain/image.ts) の純粋関数について、異常系・エッジケースの単体テストを拡充し回帰検知力を高める。

## 要件・仕様

- **`snapshotStore.ts` のテスト拡充**
  - `getLocalSnapshotKey` の単体テストを追加する。
  - 破損レコード時の `load() -> null`、`openDatabase` / `load` / `save` / `clear` 各 `onerror`（`error` が `null` のときの `LocalizedError` フォールバック含む）の IndexedDB エラー経路、空値・境界値のテストを追加する。
- **`image.ts` のテスト拡充**
  - `blobToBase64`（通常・チャンク境界超過サイズ・空 Blob）の単体テストを追加する。
  - ブラウザ API 依存の `processImageToWebp` は E2E と役割分担を維持し、Node 環境で到達不能な分岐は追わない。
- **カバレッジ計測スコープ**
  - [vite.config.ts](../../../vite.config.ts) の `coverage.include` は純粋 TS 層のみを維持する（`src/stores/`・`src/hooks/` への拡張は行わない）。

## 完了条件

- 上記異常系・エッジケースのテストが追加され、`snapshotStore.ts` の branches が `75%〜80%` 前後を目安に改善し、`image.ts` の `blobToBase64` テストが追加されていること。
- `npm test` および `npm run build` がパスすること（純粋な単体テスト追加のみのため E2E 実行は不要）。
