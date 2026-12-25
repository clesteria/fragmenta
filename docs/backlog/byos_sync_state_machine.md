# BYOS 同期状態の Discriminated Union（状態機械）化

- **想定区分（目安）**: PATCH

## 概要

`src/stores/byosSyncStore.ts` および `src/stores/notesStore.ts` に並列で存在する同期・認証・エラー状態の boolean / nullable シグナルを、排他的な Discriminated Union（Finite State Machine）へ整理する。

> [!NOTE]
> v1.6.2 の `docs/tasks/v1.6.2/02_byos_partial_sync_state_clarity.md`（`RemotePartialSyncError` 再試行時の不要画像削除漏れ修正）で同期周辺の挙動修正を先に完了させ、安定した後の次期バージョン以降で着手する。

## 現状と課題

- `ModalState` / `DeckModalState` / `TransactionResult` は Discriminated Union で排他表現できている一方、同期・エラー状態は `isSyncing` / `hasPendingChanges` / `syncConflict` / `isAutoSyncPausedByAuthError` / `transientFailureCount` / `error` の複数シグナルが並列に管理されている。
- 型レベルで不正な状態の組み合わせ（例: コンフリクト中かつ自動同期一時停止・別エラー残存など）を排除できず、トースト・バナー・ボタン活性制御の条件分岐が複雑になりやすい。

## 対応方針

- 排他的な同期状態を単一の Discriminated Union（例: `idle` | `syncing` | `conflict` | `pausedAuth` | `error`）で表現し、状態遷移を明確化する。
- `hasPendingChanges` のような直交する属性は無理に直積へ押し込まず、排他的な状態だけを union にまとめる。
- UI 側（バナー・トースト・同期ボタン活性制御）の条件分岐を新しい状態表現へ追従させ、`byosSyncStore.test.ts` / `notesStore.test.ts` で遷移パターンを検証する。
