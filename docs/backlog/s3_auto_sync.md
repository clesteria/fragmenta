# S3 連携時の定期／操作後自動同期

- **想定区分（目安）**: MINOR

## 概要

外部ストレージ（特にコミット履歴を汚さない S3 互換ストレージ）利用時、個人利用を前提として手動 Save のみに頼らず、一定時間の操作停止後（デバウンス）や定期タイミングで未同期変更を自動同期できるようにする。

## 現状と課題

- [byosSyncStore.ts](../../src/stores/byosSyncStore.ts#L110-L141) は 30 秒ごとの軽量ポーリングでリモート更新の検知（`checkRemoteUpdate` / `syncFromRemote`）のみを行っており、`hasPendingChanges === true` のローカル変更はユーザーが明示的に `Save` を押すまでリモートへ反映されない。
- 個人利用環境では保存忘れによる端末間のズレやページ離脱時の `beforeunload` 警告がストレスになりやすい。

## 対応方針

- S3 プロバイダ（`providerType === 's3'`）向けに、操作後デバウンス（または定期）で `pushPendingChanges()` を自動実行する仕組みを検討する（Storage 設定での ON/OFF 切り替え可否も含む）。
- 削除 Undo 猶予中（`deleteUndo !== null`）やモーダル編集中（`isAnyModalOpen()`）は自動 push を抑止し、Undo との衝突や編集中の割り込みを防ぐ。
- バックグラウンド自動同期での一時失敗・`RemotePartialSyncError` 時は `hasPendingChanges` を維持しつつ通知の過剰割り込みを抑え、競合時は既存の Strong ETag（`If-Match`）と `syncConflict` 解消フローへフォールバックさせる。
