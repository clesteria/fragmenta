# Task 02: `byosNoteRepository.ts` の責務分割（挙動変更なし）

## 目的

肥大化していた `src/repositories/byosNoteRepository.ts`（当初 949 行）から、画像同期・キャッシュ・クリーンアップ、Push 同期、Pull 同期（リモート上書き）の責務を一方向依存で分離し、`ByosNoteRepository` を状態所有・公開契約・ローカル操作委譲のファサードとして整理する。

> [!NOTE]
> 初回実施（`15f6a72`）では `byosImageSync.ts` と `byosPushSync.ts` のみ切り出し、Task 03（`a7866d7`）と重なる Pull 同期側を本体に残していた。本改訂では、残っていた Pull 同期・リモート上書き責務も `byosPullSync.ts` として切り出し、Push / Pull の対称な責務分離を完了させる。

## 不変条件

- `ByosNoteRepository` クラスおよび `ByosNoteRepositoryOptions` の公開インターフェース・振る舞い（リビジョン管理、競合検知、`pushQueue` 直列化、修復警告、部分同期エラー）を維持する。
- 切り出し先モジュールは `src/repositories/` 配下の内部モジュールとして配置し、`src/repositories/index.ts` の公開エクスポート契約を変更しない。また、UI ランタイム（`solid-js` / `@solidjs/*`）へ依存しない純粋な TypeScript 層として維持する。
- 挙動変更を原則混ぜない。特に Task 03（`a7866d7`）で修正済みの以下を維持する。
  - `pullAndOverwriteSnapshot()` の `notModified` / 同一 revision 分岐で `loadFromLocalCache({ notifyWorkspaceMeta: false })` を呼ぶことによる、`onRemoteWorkspaceMeta` の重複通知回避。
  - `shouldUseRemoteMeta` / `shouldOverwriteMeta` の判定条件（`allowWorkspaceMetaOverwrite || !hasPending`）と、スナップショット内の `workspace` メタ保存・通知順序。
  - `acceptRemoteSnapshot()` が既存 `record.workspace` を保持しつつ `syncedImageIds`・`stagedRemoteImageIds`・`pendingRemoteDeleteImageIds` を更新すること。
  - 例外（設計改善として許容する唯一の差）: `snapshotStore.save` 自体が失敗した場合、従来はメモリ状態が先に書き換わっていたが、本タスクでは戻り値 `stateUpdate` で反映することでメモリ状態と IndexedDB の不整合を防ぐ。

## 非対象・決定済みトレードオフ

- `checkRemoteUpdate()`（22 行程度）はクラス内部の `hasDetectedRemoteUpdate` / `detectedRemoteEtag` フラグを直接扱う薄い読み取り専用チェックであるため、本体に残す。
- CRUD・バルク・commit 系メソッド群（`commitCreateNote`〜`restoreSnapshot`）は `applyLocalMutation()` や `savePendingSnapshot()` への薄い委譲であるため、過度な細分化を避けて本体に残す。
- `CardChainFocusModal.tsx`・`TopActionBar.tsx`・`notesStore.ts` の分割は本タスクに含めない（[split_large_core_modules.md](../../backlog/split_large_core_modules.md) で管理）。
- 既存テスト（`src/repositories/byosNoteRepository.test.ts`）のテストケース意図・アサーション内容を変更しない。

## 要件・仕様

- **分割構成（一方向・非循環依存）**
  - 具体的な行数目標ではなく、適切な責務粒度での分離を第一目的とする。リポジトリの分割・命名基準（`*Helpers` のような汎用名を使わず責務を直接表す名詞句で命名する）に合わせ、以下の 3 モジュール構成とする。
    - **`src/repositories/byosImageSync.ts`（実施済み・画像同期・キャッシュ・クリーンアップ）**:
      - `rollbackStagedRemoteImages` / `cleanupOrphanedLocalImages` / `fetchImageBlobWithCache`
    - **`src/repositories/byosPushSync.ts`（実施済み・Push 同期計画・実行・リカバリ）**:
      - `buildDeleteCandidateImageIds` / `buildPartialSyncRecoverySnapshot` / `executePushPendingChanges`
    - **`src/repositories/byosPullSync.ts`（今回追加・Pull 同期・リモート上書き）**:
      - `isSameWorkspaceRemoteMeta`（`WorkspaceRemoteMeta` の同値比較）
      - `executePullAndOverwriteSnapshot`（`pullAndOverwriteSnapshot()` 相当）
        - `remoteProvider.pull`（`ifNoneMatch` 制御）、`notModified` / 同一 revision 時のキャッシュ再利用分岐（`loadFromLocalCache({ notifyWorkspaceMeta: false })` のコールバック経由）、`workspace` メタ上書き判定および通知（Task 03 の挙動を完全維持）、`rescueSnapshotNotes` と修復警告の返却、`snapshotStore.save` までを担当する。
        - 状態更新と後処理は案 B-2 に従い、戻り値（`result` / `stateUpdate` / 後処理用 `cleanupContext` 等）で `ByosNoteRepository` へ返す。`ByosNoteRepository` は `stateUpdate` を反映した後、`cleanupContext` がある場合のみ `byosImageSync.ts` の `rollbackStagedRemoteImages` / `cleanupOrphanedLocalImages` を呼ぶ。
        - 分岐別の `stateUpdate` 内容は以下のとおり。
          - **キャッシュ再利用分岐**（`notModified` または `!force && pulled.revision !== null && pulled.revision === currentRevision`、かつ `cached !== null`）: `currentRevision` / `pendingChanges` は `loadFromLocalCache({ notifyWorkspaceMeta: false })` 側で更新し、Pull 側では `pulled.etag` が truthy のときのみ `currentEtag` を更新する（falsy なら既存値維持）。`resetRemoteUpdateDetection()` は呼ばず、後処理（ロールバック／孤立削除）も行わない。戻り値の `SyncResult.revision` は引数で渡した古い `currentRevision` ではなく `cached.revision` を参照する。
          - **新規上書き分岐**（上記以外、または `cached === null` 時のフォールスルー）: `currentRevision = pulled.revision`、`currentEtag = pulled.etag`、`pendingChanges = false`、`resetRemoteUpdateDetection()` をすべて更新する。`updated` は `pulled.revision !== currentRevision || force` で判定する。
      - `executeAcceptRemoteSnapshot`（`acceptRemoteSnapshot()` 相当）
        - リモートスナップショットの永続化（既存 `record.workspace` 保持）までを担当し、戻り値で `stateUpdate`（`revision` / `etag` / `pendingChanges: false` / `resetRemoteUpdateDetection: true`）と後処理用コンテキスト（`previousRecord` / `nextNotes`）を返す。
        - `localMutationGeneration += 1` は `ByosNoteRepository.acceptRemoteSnapshot()` が `executeAcceptRemoteSnapshot` 呼び出し前に実行する。
        - `ByosNoteRepository.acceptRemoteSnapshot()` は `stateUpdate` を反映した後、`getToken().catch(() => null)` でトークン取得失敗を吸収しつつ `rollbackStagedRemoteImages` / `cleanupOrphanedLocalImages` を呼び出す。
  - **依存関係**:
    - `byosNoteRepository.ts` → `byosPullSync.ts` / `byosPushSync.ts` / `byosImageSync.ts`
    - `byosPullSync.ts` および `byosPushSync.ts` は `byosImageSync.ts` に依存せず、ともに「同期 I/O・永続化を行い、状態更新は戻り値 `stateUpdate` で返す」対称なモジュールとする。画像ロールバック・孤立画像削除はファサード（`byosNoteRepository.ts`）が `stateUpdate` 反映後に `byosImageSync.ts` へ委譲する。
  - **`src/repositories/byosNoteRepository.ts`（既存・状態所有と公開 API ファサード）**:
    - 状態フィールド・`loadFromLocalCache`・`syncFromRemote`・`discardPendingChanges`・`checkRemoteUpdate`・`pushPendingChanges`（`pushQueue` 直列化）・`applyLocalMutation`・`savePendingSnapshot`・CRUD / バルク / commit 委譲・`getImageBlob` / `restoreSnapshot` に集中させる。
- **新設モジュールの単体テスト**
  - 既存の `src/repositories/byosNoteRepository.test.ts` は変更せず結合・ファサードの回帰検証として維持したうえで、`src/repositories/byosPullSync.test.ts` を追加する（`byosImageSync.test.ts` / `byosPushSync.test.ts` は実施済み）。
  - `byosPullSync.test.ts` では以下を直接アサートする。
    - `isSameWorkspaceRemoteMeta` の一致・各フィールド不一致・`undefined` 境界
    - キャッシュ再利用分岐:
      - `notModified` / 同一 revision 時に `loadFromLocalCache({ notifyWorkspaceMeta: false })` でキャッシュを再利用し、`onRemoteWorkspaceMeta` が 1 回だけ（または条件に応じて非発火で）呼ばれること
      - `pulled.workspace` と `record.workspace` が同値（`isSameWorkspaceRemoteMeta === true`）のときは `snapshotStore.save` を呼ばないこと、異なるときのみ呼ぶこと
      - `SyncResult.revision` が引数 `currentRevision` ではなく `cached.revision` を返すこと
      - `pulled.etag` が truthy のときのみ `etag` を更新し、falsy 時は既存値を維持・検知リセットを行わないこと
      - `notModified` / 同一 revision でも `loadFromLocalCache` が `null` を返した場合は新規上書き分岐へフォールスルーすること
    - 新規上書き分岐:
      - `hasPendingChanges: true` かつ `allowWorkspaceMetaOverwrite: false` の場合にリモート `workspace` メタで上書きしないこと、`allowWorkspaceMetaOverwrite: true` では上書きすること
      - `hasPendingChanges: true` かつ `allowWorkspaceMetaOverwrite: false` で `previousRecord.workspace` が未設定の場合、`snapshotStore` には `pulled.workspace` がフォールバック保存される一方、`onRemoteWorkspaceMeta` は非発火であること
      - `onRemoteWorkspaceMeta` が `snapshotStore.save` より前に呼ばれること
      - `updated` が `pulled.revision !== currentRevision || force` で判定されること
      - 修復警告返却・スナップショット保存・`stateUpdate` および後処理用コンテキスト（`previousRecord` / `nextNotes` / `token`）返却
    - `executeAcceptRemoteSnapshot`:
      - 既存 `workspace` メタ保持・`syncedImageIds` 再計算・`stateUpdate` および後処理用コンテキスト（`previousRecord` / `nextNotes`）返却

### `executePullAndOverwriteSnapshot` 分岐マトリクス

| 分岐条件                                              | `cached` | `hasPending`          | `allowWorkspaceMetaOverwrite`     | `pulled.workspace` | `onRemoteWorkspaceMeta`                    | `snapshotStore.save`                    | 状態更新・戻り値                                                                                              |
| ----------------------------------------------------- | -------- | --------------------- | --------------------------------- | ------------------ | ------------------------------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `notModified` または (`!force` かつ同一非 `null` rev) | あり     | 任意                  | 任意                              | なし               | `record.workspace` あり時のみ 1 回         | 呼ばない                                | `etag` は `pulled.etag` が truthy 時のみ更新。検知リセットなし。`updated: false`、`revision: cached.revision` |
| `notModified` または (`!force` かつ同一非 `null` rev) | あり     | `false` または `true` | `allow=true` または `!hasPending` | あり               | `pulled.workspace` を 1 回                 | `record.workspace` と不一致時のみ更新   | 同上                                                                                                          |
| `notModified` または (`!force` かつ同一非 `null` rev) | あり     | `true`                | `false`                           | あり               | `record.workspace` あり時のみ 1 回         | 呼ばない                                | 同上                                                                                                          |
| `notModified` または (`!force` かつ同一非 `null` rev) | `null`   | —                     | —                                 | —                  | 新規上書き分岐へフォールスルー             | 新規上書き分岐へフォールスルー          | 新規上書き分岐へフォールスルー                                                                                |
| 新規上書き                                            | —        | `false`               | 任意                              | あり               | `save` より前に `pulled.workspace` を 1 回 | 保存（`workspace` は `pulled ?? prev`） | `revision` / `etag` / `pendingChanges: false` / 検知リセット。`updated: rev変更 \|\| force`                   |
| 新規上書き                                            | —        | `true`                | `true`                            | あり               | `save` より前に `pulled.workspace` を 1 回 | 保存（`workspace` は `pulled ?? prev`） | 同上                                                                                                          |
| 新規上書き                                            | —        | `true`                | `false`                           | あり               | 非発火                                     | 保存（`workspace` は `prev ?? pulled`） | 同上                                                                                                          |
| 新規上書き                                            | —        | 任意                  | 任意                              | なし               | 非発火                                     | 保存（`workspace` は `prev`）           | 同上                                                                                                          |

- **挙動変更禁止**
  - リモート通信回数・アクション順序・スナップショット保存タイミング・エラー型・`onRemoteWorkspaceMeta` 通知回数および順序を同一に保つ。

## 完了条件

- `byosPullSync.ts` が追加され、Pull 同期・リモート上書き責務が一方向・非循環依存で分離されていること（特定の数値目標は設けない）。
- `byosNoteRepository.ts` から `isSameWorkspaceRemoteMeta` の直接定義・参照が除去されていること。
- `ByosNoteRepository` 側で `stateUpdate` 反映後に `rollbackStagedRemoteImages` / `cleanupOrphanedLocalImages` を呼び、`acceptRemoteSnapshot()` では呼び出し前に `localMutationGeneration += 1`、`getToken().catch(() => null)` による失敗吸収を行うこと。
- `src/repositories/byosPullSync.test.ts` が追加され、切り出した責務の契約・通知順序・境界条件が直接アサートされていること。
- 完了報告時に、移動した責務・維持した公開契約と実装箇所・検証手段の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- リポジトリ層の変更を含むため、`npm run build` 後に対象範囲の `npx playwright test e2e/byos-mock.spec.ts e2e/byos-recovery-and-images.spec.ts --project=blink` がパスすること。
