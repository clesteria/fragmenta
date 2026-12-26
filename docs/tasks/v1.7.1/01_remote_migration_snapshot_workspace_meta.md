# Task 01: `remoteMigration.ts` のスナップショット保存時の `workspace` メタ情報漏れ修正

## 目的

[remoteMigration.ts](../../../src/byos/remoteMigration.ts) の `pushWorkspaceBundlesToRemote` がローカルスナップショットへ保存する際、`workspace` メタ情報（`toWorkspaceRemoteMeta(bundle.meta)`）を保存していない不整合を解消し、通常保存パス（[byosNoteRepository.ts](../../../src/repositories/byosNoteRepository.ts)）と挙動を揃える。

## 要件・仕様

- **`pushWorkspaceBundlesToRemote` の修正**
  - [remoteMigration.ts](../../../src/byos/remoteMigration.ts) の `snapshotStore.save(...)` 呼び出しに `workspace: toWorkspaceRemoteMeta(bundle.meta)` を追加する。
- **単体テストの追加**
  - [remoteMigration.test.ts](../../../src/byos/remoteMigration.test.ts) で、保存されたスナップショットの `workspace` フィールドを検証するアサーションを追加する。
  - 任意フィールド（`icon`, `showNoteDate`, `noteDateFormat`, `focusNoteDateFormat`, `readOnlySortBy`）が保持されること。
  - ローカル専用フィールド（`byosConfig`, `updatedAt`, `syncFilePath`）が混入しないこと。

## 完了条件

- `pushWorkspaceBundlesToRemote` 実行後のローカルスナップショットに `workspace` メタ情報が保存され、ローカル専用フィールドが混入しないことが単体テストで検証されていること。
- `npm test` および `npm run build` がパスすること。
- `src/byos/` の永続化契約を変更するため、対象範囲の `--project=blink` E2E（例: `e2e/byos-mock.spec.ts` / `e2e/byos-recovery-and-images.spec.ts`）がパスすること。
