# Task 01: `CardWriteModal` 内の到達不能な競合 UI と旧 `commit*` 競合契約を削除

## 目的

オフラインファースト／ローカルバッファリング方式への移行後に到達不能となっている `CardWriteModal` 内の競合バナー（`ConflictBanner`）と、それに伴う未使用の `commit*` 引数・分岐・配線を削除する。競合検出と解決の経路を `pushPendingChanges()`（`byosPushSync.ts`）と `Notifications` ベル（`sync-conflict`）側へ一本化する。

## 不変条件

- `pushPendingChanges()` における `TransactionResult`（`status: 'committed' | 'conflict'`）および `acceptRemoteConflict`（`src/stores/byosSyncStore.ts` 経由の `sync-conflict` 解決フロー）の契約・挙動を維持する。
- `commitCreateNote` / `commitCreateLinkedNote` / `commitUpdateNote` / `commitDeleteNote` は従来通りローカル確定（`status: 'committed'`）を行い、同期キュー・スナップショット保存の挙動を変えない。
- 他のモーダル・コンポーネントから利用されない `ConflictBanner.tsx` を残さない。

## 非対象・決定済みトレードオフ

- `src/components/modal/CardWriteBanners.tsx` の `txError`（`StatusBanner`）のトースト移行は本タスクに含めず、Task 05 で扱う。
- `src/stores/notesStore.ts` のファイル分割（`split_large_core_modules.md`）は本タスクに含めない。
- `byosPushSync.ts` / `byosPullSync.ts` / `snapshotStore.ts` で現役の `baseRevision` および `forceOverwrite` は変更しない。

## 要件・仕様

- **1. UI 層の到達不能な競合コード・コンポーネント削除**
  - `src/components/ui/ConflictBanner.tsx` を削除する。
  - `src/components/modal/CardWriteBanners.tsx` から `ConflictBanner` の import・描画および関連 props（`hasConflict` / `onAcceptRemoteConflict` / `onForceOverwriteConflict` / `isSaving` / `locale`）、未使用となる `DEFAULT_LOCALE` / `getLocalizedText` / `Locale` import を削除する。
  - `src/components/modal/CardWriteModal.tsx` から以下を削除する。
    - `ConflictState` 型、`conflictState` シグナル、および `result.status === 'conflict'` の分岐
    - `currentRevision` prop、`baseRevision` シグナル・同期処理・`commit*` への引き渡し
    - `forceOverwrite` パラメータ・`handleResolveAcceptRemote`・`handleResolveForceOverwrite`
    - `useModalSubmitShortcut` の `enabled` 条件内の `conflictState() === null`
    - `CardWriteBanners` への `locale` / `isSaving` 受け渡し
    - `onAcceptRemoteConflict` prop および `onCommitCreate` / `onCommitCreateLinked` / `onCommitUpdate` / `onCommitDelete` シグネチャの `baseRevision` / `options`（戻り値型は `CommittedTransactionResult` へ縮小）
  - `src/components/modal/AppModals.tsx` から `revision` prop、`CardWriteModal` への `currentRevision={props.revision}` および `onAcceptRemoteConflict` 配線を削除する。
  - `src/App.tsx` から `AppModals` への `revision={revision()}` および `onAcceptRemoteConflict` 配線を削除する（`createByosSyncStore` 向けの `revision` / `acceptRemoteConflict` と `Notifications` ベル側の `sync-conflict` 解決フローは維持する）。
  - `vite.config.ts` の `build.rolldownOptions.output.codeSplitting.groups`（`modal-shared`）の `test` 正規表現から `ConflictBanner` を削除する。

- **2. リポジトリ／ストア層の未使用引数削除と戻り値型縮小**
  - `src/repositories/noteRepository.ts` で `CommittedTransactionResult = Extract<TransactionResult, { status: 'committed' }>` を定義（`src/repositories/index.ts` から再エクスポート）し、`SyncableNoteRepository` の以下 4 メソッドから未使用の `baseRevision?: string | null` および `options?: { forceOverwrite?: boolean }` を削除する。あわせて戻り値型を `CommittedTransactionResult`（`commitCreateNote` / `commitCreateLinkedNote` は `{ result: CommittedTransactionResult; createdId: string }`）へ縮小する。`pushPendingChanges()` の戻り値型は `TransactionResult` のまま維持する。
    - `commitCreateNote`
    - `commitCreateLinkedNote`
    - `commitUpdateNote`
    - `commitDeleteNote`
  - `src/repositories/byosNoteRepository.ts` の同 4 メソッドから `_baseRevision` / `_options` を削除し、戻り値型を `CommittedTransactionResult` 系へ統一する。あわせて `createNote` / `updateNote` / `deleteNote` 内の到達不能な `if (result.status === 'conflict') { throw new RemoteConflictError() }` 分岐および未使用となる `RemoteConflictError` の import を削除する。
  - `src/stores/notesStore.ts` の `commitCreateNote` / `commitCreateLinkedNote` / `commitUpdateNote` / `commitDeleteNote` から未使用の `baseRevision` / `txOptions` を削除し、戻り値型を `CommittedTransactionResult` へ縮小する。あわせて `runNoteTransaction` と `commitDeleteNote` 内の不要な `status === 'committed'` ガードを削除する。
  - `src/components/modal/CardWriteModal.tsx` の `onCommitCreate` / `onCommitCreateLinked` / `onCommitUpdate` / `onCommitDelete` の戻り値型を `CommittedTransactionResult` へ揃え、`TransactionResult` の import を置き換える。

- **3. 契約の維持範囲（マトリクス）**

| 経路                                                                                 | 対象シンボル                                                                                                                                                                                                                                        | 扱い       |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `CardWriteModal` → `commit*`                                                         | `baseRevision` / `options.forceOverwrite` / `ConflictState` / `conflictState` / `handleResolveForceOverwrite` / `ConflictBanner`                                                                                                                    | 削除       |
| `CardWriteModal` → `CardWriteBanners`                                                | `hasConflict` / `onAcceptRemoteConflict` / `onForceOverwriteConflict` / `isSaving` / `locale`                                                                                                                                                       | 削除       |
| `CardWriteModal` → `AppModals` → `App.tsx`                                           | `onAcceptRemoteConflict` / `currentRevision` / `revision` prop 配線                                                                                                                                                                                 | 削除       |
| `vite.config.ts`（`modal-shared` チャンク定義）                                      | `test` 正規表現内の `ConflictBanner`                                                                                                                                                                                                                | 削除       |
| `SyncableNoteRepository` → `ByosNoteRepository` → `notesStore.ts` → `CardWriteModal` | `commit*Note` の戻り値型（`CommittedTransactionResult` へ縮小）・`createNote`/`updateNote`/`deleteNote` の到達不能 `conflict` 分岐と未使用 `RemoteConflictError` import・`runNoteTransaction`/`commitDeleteNote` の `status === 'committed'` ガード | 縮小・削除 |
| `byosSyncStore.ts` → `byosNoteRepository.pushPendingChanges`                         | `TransactionResult` / `forceOverwrite` / `acceptRemoteConflict` / `revision`                                                                                                                                                                        | 維持       |

- **4. 単体テストの整理**
  - `src/stores/notesStore.test.ts` の `commitUpdateNote` / `commitDeleteNote` / `commitCreateNote` / `commitCreateLinkedNote` 呼び出しから旧引数（`baseRevision: null`）を削除する。
  - `byosPushSync.test.ts` / `byosSyncStore.test.ts` / `byosNoteRepository.test.ts` における `pushPendingChanges()` の競合検出・`forceOverwrite: true` テストは維持する。

## 完了条件

- 上記「要件・仕様」およびマトリクスの全項目が、対応する単体テスト・型チェック・ビルド検査で確認済みであること。
- `ConflictBanner` / `onAcceptRemoteConflict`（`CardWriteModal` 経路）および `CardWriteModal` 向けの `currentRevision` 配線への参照が残っていないこと。
- 完了報告時に、要件・マトリクス行と実装箇所・検証手段の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- リポジトリ層・ストア層の契約を変更するため、`npm run build` 後に対象 E2E spec（`e2e/note-crud.spec.ts` / `e2e/byos-recovery-and-images.spec.ts`）の `npx playwright test --project=blink` がパスすること。
