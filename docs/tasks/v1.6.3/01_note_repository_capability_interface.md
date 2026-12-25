# Task 01: NoteRepository の能力別インターフェース分離と instanceof 分岐の解消

## 目的

`src/stores/notesStore.ts` 内に散在する `instanceof ByosNoteRepository`（17 箇所）および `instanceof LocalNoteRepository`（1 箇所）の具象クラス分岐を、能力別インターフェース（Interface Segregation）と型ガード関数へ置き換える。次期 `v1.7.0` でリポジトリ内部・ストレージ層を大きく改修する前に、ストア層とリポジトリ層の契約境界を固定する。

## 要件・仕様

- **能力別インターフェース・型ガードの定義（`src/repositories/`）**
  - `src/repositories/noteRepository.ts`（または同ディレクトリ内の専用型定義モジュール）に、以下の能力を表す契約と型ガード関数を定義し、`src/repositories/index.ts` から再エクスポートする。
    - 同期・リビジョン管理・トランザクション・リモート確認・破棄・未同期フラグ等を扱う `SyncableNoteRepository`（`getRevision` / `hasPendingChanges` / `markPendingChanges` / `syncFromRemote` / `checkRemoteUpdate` / `discardPendingChanges` / `pushPendingChanges` / `acceptRemoteSnapshot` / `commitCreateNote` / `commitCreateLinkedNote` / `commitUpdateNote` / `commitDeleteNote`）と型ガード `isSyncableNoteRepository(repo)`
    - 既存 `repo instanceof LocalNoteRepository`（`src/stores/notesStore.ts` の `createLinkedNote` 呼び出し）を置き換える能力インターフェースまたは `NoteRepository` 側のオプショナル契約・型ガード（例: `hasCreateLinkedNote(repo)` または `LinkedNoteCreatableRepository`）
  - インターフェース層から具象実装への逆依存を避けるため、現在 `src/repositories/byosNoteRepository.ts` で定義されている `TransactionResult` / `SyncResult` は `src/repositories/noteRepository.ts`（または共通型定義モジュール）へ移動し、`byosNoteRepository.ts` および `src/repositories/index.ts` から再エクスポートする。
  - `ByosNoteRepository` は `SyncableNoteRepository` を、`LocalNoteRepository` は `createLinkedNote` 側の契約を別インターフェースにする場合にそれを `implements` する。
  - `src/repositories/` の純粋 TypeScript 層としての制約（`solid-js`・UI 層非依存）を維持する。
- **ストア層の具象クラス依存の除去（`src/stores/notesStore.ts`）**
  - `src/stores/notesStore.ts` から `ByosNoteRepository` / `LocalNoteRepository` の値・型 import をすべて除去し、17 箇所の `instanceof ByosNoteRepository`、1 箇所の `instanceof LocalNoteRepository`、および `runNoteTransaction` の引数型注釈（`byosAction: (repo: ByosNoteRepository) => Promise<TransactionResult>`）を型ガード・契約ベースへ置き換える。
  - 対象外: `RemoteAuthError` / `RemotePartialSyncError` の `instanceof` 判定（エラー型の判別）、および `src/stores/noteRepositoryStore.ts` / `src/stores/byosAuthStore.ts` / `src/repositories/dataTransfer.ts` における `new` による具象クラス生成箇所。
  - 既存の公開 API・同期挙動・エラー処理は変更しない。
- **テスト**
  - `src/stores/notesStore.test.ts` および関連するリポジトリテストで、同期対応／非対応・`createLinkedNote` 対応／非対応の契約境界が保たれることを確認する。

## 完了条件

- `src/stores/notesStore.ts` 内に `ByosNoteRepository` / `LocalNoteRepository` への import・型参照・`instanceof` が残っていないこと。
- 同期対応・非対応双方の既存挙動に回帰がないこと。
- `npm test` および `npm run build` がパスすること。
