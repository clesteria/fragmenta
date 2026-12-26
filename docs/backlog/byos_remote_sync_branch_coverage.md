# `remoteStorage.ts` / `s3SigV4.ts` / `byosNoteRepository.ts` の分岐カバレッジ改善

- **想定区分（目安）**: OTHER

## 概要

外部ストレージ通信・署名・同期リポジトリの中核である [remoteStorage.ts](../../src/byos/remoteStorage.ts)・[s3SigV4.ts](../../src/byos/s3SigV4.ts)・[byosNoteRepository.ts](../../src/repositories/byosNoteRepository.ts) について、未カバー分岐の単体テストを拡充する。

> [!NOTE]
> 未カバー分岐の総数が多い（合計 200 超）ため、他のカバレッジ改善項目（[snapshot_and_image_branch_coverage.md](snapshot_and_image_branch_coverage.md)・[byos_auth_migration_branch_coverage.md](byos_auth_migration_branch_coverage.md)）とは切り分けて実施する。ミューテーションテストの導入は [mutation_testing_adoption.md](pending/mutation_testing_adoption.md) で保留中。

## 現状と課題

- [remoteStorage.ts](../../src/byos/remoteStorage.ts): lines `76.92%` / branches `58.33%`（未カバー分岐 70）
- [s3SigV4.ts](../../src/byos/s3SigV4.ts): branches `57.14%`（未カバー分岐 15）
- [byosNoteRepository.ts](../../src/repositories/byosNoteRepository.ts): branches `65.52%`（未カバー分岐 121）

## 対応方針

- `remoteStorage.ts`: API エラー応答（401 / 403 / 404 / 409 / 429 / 5xx）・エラー本文サニタイズ・エンコード/パス境界などの異常系をテストする。
- `s3SigV4.ts`: クエリパラメータ有無・URL エンコード境界・ヘッダ正規化などの分岐をテストする。
- `byosNoteRepository.ts`: 競合解決・画像同期/削除失敗・破損スナップショット復旧・メタ情報差分検知など主要な同期異常系をテストする。
- 完了基準は上記異常系・エッジケースの検証完了とする（数値目安: branches `75%〜80%` 前後）。到達不能な防御的コードは無理に踏まない。
