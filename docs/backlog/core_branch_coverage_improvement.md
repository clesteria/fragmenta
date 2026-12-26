# コア層（`domain` / `byos` / `repositories` / `storage`）の分岐カバレッジ改善

- **想定区分（目安）**: OTHER

## 概要

障害耐性・認証・同期処理に直結するコア層モジュールのうち、分岐カバレッジ（branches）が低いファイルについて単体テストを拡充し、回帰検知力を高める。

> [!NOTE]
> ミューテーションテストの導入は [mutation_testing_adoption.md](pending/mutation_testing_adoption.md) で保留中。まず本項目で既存コア層の分岐カバレッジ底上げを行う。

## 現状と課題

`coverage/coverage-summary.json` 上は全体 lines `90.37%` / branches `77.06%` だが、以下のモジュールで未カバー分岐が多い。

- [snapshotStore.ts](../../src/storage/snapshotStore.ts): branches `47.05%`（`getLocalSnapshotKey` の単体テストなし、破損レコード時の `load() -> null` や IndexedDB エラー経路が未検証）
- [image.ts](../../src/domain/image.ts): lines `38.09%` / branches `48.14%`（`blobToBase64` は Node 環境でも単体テスト可能）
- [oauthPkce.ts](../../src/byos/oauthPkce.ts): lines `75.8%` / branches `51.16%`（未カバー分岐 42）
- [remoteMigration.ts](../../src/byos/remoteMigration.ts): lines `64.17%` / branches `55.55%`（未カバー分岐 16）
- [s3SigV4.ts](../../src/byos/s3SigV4.ts): branches `57.14%`（未カバー分岐 15）
- [remoteStorage.ts](../../src/byos/remoteStorage.ts): lines `76.92%` / branches `58.33%`（未カバー分岐 70）
- [byosNoteRepository.ts](../../src/repositories/byosNoteRepository.ts): branches `65.52%`（未カバー分岐 121）

また、[vite.config.ts](../../vite.config.ts) の `coverage.include` は `domain` / `byos` / `repositories` / `storage` のみで、`src/stores/`・`src/hooks/` は計測対象外となっている。

## 対応方針

- 特に `v1.7.0` でローカル永続化の統合先となった `snapshotStore.ts` および認証・同期系の `oauthPkce.ts` / `remoteStorage.ts` / `byosNoteRepository.ts` を優先し、異常系・エッジケースの分岐テストを追加する。
- `image.ts` の `blobToBase64` の単体テストを追加する（ブラウザ API 依存の `processImageToWebp` は E2E と役割分担を維持）。
- 必要に応じて `vite.config.ts` の `coverage.include` へ `src/stores/`・`src/hooks/` を追加するかを検討する。
