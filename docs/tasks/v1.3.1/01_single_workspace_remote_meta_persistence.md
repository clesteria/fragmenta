# Task 01: 単一ワークスペース固定モード時のリモートメタ情報永続化と依存分離

## 目的

単一ワークスペース固定モード（`VITE_ENABLE_WORKSPACES=false` ＋公開モード）において、リモートの `notes.json`（`version: 3`）に設定された `workspace` メタ情報（表示名・アイコン・表示設定等）が初期同期・キャッシュ復元・304 応答を通じて正しく反映・維持されるようにする。あわせて、メタ情報反映に伴う `ByosNoteRepository` の不要な再生成を抑止する。

## 要件・仕様

- **`SnapshotRecord` への `workspace` メタ情報保持とキャッシュ復元時通知**
  - `src/storage/snapshotStore.ts` の `SnapshotRecord` に `workspace?: WorkspaceRemoteMeta` を追加する。
  - `src/repositories/byosNoteRepository.ts` の `pullAndOverwriteSnapshot` でリモート本体取得時に `pulled.workspace` をスナップショットへ保存し、`loadFromLocalCache`（および `notModified`（304）／`revision` 一致によるキャッシュ復元時）にも `record.workspace` が存在すれば `onRemoteWorkspaceMeta` を呼び出す。これにより、`notes.json` 由来のメタ情報も `notes`・`tag_configs`・`decks` と同様に `SnapshotRecord` に一元化して再読込後に復元できるようにする。
  - `byosNoteRepository.ts` 内で `SnapshotRecord` を上書き保存する他の経路（`savePendingSnapshot`、`push` の `committed` 時／`RemotePartialSyncError` 時、`acceptRemoteSnapshot`）でも、`record.workspace`（および `committed` 時の最新 `workspaceMeta`）を欠落させずに引き継ぐ。
- **接続先と表示メタ情報のリアクティブ依存分離（`ByosNoteRepository` 再生成抑止）**
  - `src/stores/noteRepositoryStore.ts` の `createNoteRepositoryMemo` において、`ByosNoteRepository` の再生成トリガとなるリアクティブ依存を接続先キー（`workspace.id`・`syncFilePath`・`byosConfig`）に限定し、`getWorkspaceMeta`（および `resolveProtectedImageIds` 内の `workspaces` 参照）は生成時のクロージャではなく実行時に最新値を参照（`untrack`）する。
  - あわせて `src/App.tsx` 内の `activeWorkspace()` 参照箇所（`sortScopeKey` 等）でも、表示名変更によって不要な再計算・副作用が走らないことを確認・整理する。
  - これにより、`applyRemoteWorkspaceMeta` による `name` や表示設定の更新でリポジトリが再生成され、初期ロード・同期がやり直しになる現象を防ぐ。

## 完了条件

- 単一ワークスペース固定モード下において、リモートの `workspace.name` 等が `<title>`・サイドバー表示へ反映され、304 応答やページ再読込後も維持されること。
- `applyRemoteWorkspaceMeta` 実行時に `ByosNoteRepository` の再生成および不要な再同期が発生しないこと。
- 単体テスト（`SnapshotRecord.workspace` の保存・全上書き経路での引き継ぎ・キャッシュ/304復元、`ByosNoteRepository` 非再生成、固定モードのメタ反映維持）および E2E テスト（`playwright.config.ts` に追加する `VITE_ENABLE_WORKSPACES=false` ＋公開設定＋ `VITE_ENABLE_SHARE_LINK=true` ビルド用 `webServer` でのスモーク E2E による `<title>`・サイドバー反映・304/再読込維持の確認。同 `webServer` は Task 03 の共有リンク導線検証とも共用する）が追加・更新され、`npm test`・`npm run lint`・`npm run build` がパスすること。
