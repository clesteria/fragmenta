# Task 01: S3 互換連携の自動同期における誤競合検知の見直し

## 目的

S3 互換連携で自動同期を有効にしている際、単独利用（他端末からの同時更新なし）でも「他の端末やブラウザでデータが更新されています」が頻出する事象を解消する。GitLab 連携時の挙動に影響を与えず、S3 側のリビジョン比較と同期中のローカル変更保護を安定化する。

## 要件・仕様

- **S3 側の `revision` 正規化と `ETag` 欠落補完（[s3Storage.ts](../../../src/byos/s3Storage.ts)）**
  - HTTP 条件付きリクエスト（`If-None-Match` / `If-Match`）用の生 `etag` と、論理的なバージョン比較用の `revision` を分離して扱う。
  - `S3StorageProvider` で `revision` を導出する際、Weak ETag プレフィックス（`W/`）を正規化し、`GET`（Weak ETag）と `PUT`（Strong ETag）の形式差による誤不一致を防ぐ。
  - `S3StorageProvider.commitBatch()` で `PUT` レスポンスの `ETag` が `null` になった場合は、`HEAD`（または再取得）で確定 `ETag` を補完し、`revision: null` のままローカルに保存されるのを防ぐ。
  - `GitLabStorageProvider` のリビジョン処理には変更を加えない。
- **Push 通信中のローカル変更保護（[byosNoteRepository.ts](../../../src/repositories/byosNoteRepository.ts)）**
  - `ByosNoteRepository.pushPendingChanges()` の非同期通信中（`pull` 〜 `commitBatch`）に新しいローカル変更が発生した場合、完了時のスナップショット上書きによってローカル変更がロストしたり `hasPendingChanges` が誤って `false` になったりしないよう、送信時世代の検証または直列化（通信中変更の保持）を行う。
- **テスト整備**
  - [s3Storage.test.ts](../../../src/byos/s3Storage.test.ts) に Weak ETag 混在および `PUT` レスポンス `ETag` 欠落時の補完テストを追加する。
  - [byosNoteRepository.test.ts](../../../src/repositories/byosNoteRepository.test.ts) に Push 通信中の連続更新・ETag 差異時の競合判定テストを追加する。

## 完了条件

- S3 互換連携で Weak ETag 混在や `PUT` 時 `ETag` 欠落があっても、単独更新時に誤って競合バナーが出ないこと。
- Push 通信中に次のローカル変更を行っても変更が失われず、`hasPendingChanges` が維持されること。
- GitLab 連携の既存テストを含め、`npm test` および `npm run build` がパスすること。
