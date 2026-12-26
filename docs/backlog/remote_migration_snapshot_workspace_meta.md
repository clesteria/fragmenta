# `remoteMigration.ts` のスナップショット保存時の `workspace` メタ情報漏れ修正

- **想定区分（目安）**: PATCH

## 概要

[remoteMigration.ts](../../src/byos/remoteMigration.ts) の `pushWorkspaceBundlesToRemote` がローカルスナップショットへ保存する際、`workspace` メタ情報（`toWorkspaceRemoteMeta(bundle.meta)`）を保存していない不整合を修正する。

## 現状と課題

- リモートへの `commitBatch` 呼び出しでは `serializeWorkspaceData(exportedNotes, bundle.decks ?? [], toWorkspaceRemoteMeta(bundle.meta))` として `workspace` メタ情報を書き込んでいる。
- 一方、直後の `snapshotStore.save(...)` では `workspace` フィールドを省略しており、[byosNoteRepository.ts](../../src/repositories/byosNoteRepository.ts) 側の通常保存パスと挙動が揃っていない。
- 移行直後にスナップショットを参照した場合、次回のリモート同期までローカルスナップショット側の `workspace` メタ情報が欠落する。

## 対応方針

- [remoteMigration.ts](../../src/byos/remoteMigration.ts) の `snapshotStore.save(...)` に `workspace: toWorkspaceRemoteMeta(bundle.meta)` を追加する。
- [remoteMigration.test.ts](../../src/byos/remoteMigration.test.ts) で、保存されたスナップショットの `workspace` フィールドを検証するアサーションを追加する。
