# Task 04: リモート連携中ワークスペースでのインポート挙動修正

## 背景・目的

現行の `.json.gz` / `.json` インポート処理および確認ダイアログ（`ImportConfirmModal`）は、単一の BYOS 設定を前提としていた時代の「ローカル化 = 連携解除」仕様のまま残っているため、ワークスペースごとに接続先を持つ現在の設計と以下の不整合が生じている。

1. **別 ID のワークスペースをローカルへインポートした場合でも、アクティブワークスペースの BYOS 連携が解除される**:
   - `dataTransferStore.ts` の `handleImportData` で `target === 'local'` 時に無条件で `options.switchToLocalMode()` が呼ばれており、別 ID の新規ローカルワークスペースを追加するだけでも元々開いていたアクティブワークスペースがローカルモードへ切り替わってしまう。
   - `ImportConfirmModal.tsx` でも一律「連携を解除してローカル保存へ復元（Unlink and restore locally）」と表示されている。
2. **別 ID のワークスペースを現在のリモート連携先（`target === 'remote'`）へインポートした場合、ワークスペース一覧へ追加されない**:
   - `pushImportedDataToRemote`（`pushWorkspaceBundlesToRemote`）がリモート保存と `snapshotStore` 更新のみを行い、`fragmenta_workspaces_v1` へ対象ワークスペース（接続設定付き `WorkspaceMeta`）を登録していないため、`selectWorkspace` / `reloadWorkspaces` 後に一覧・選択へ反映されない。

## 作業内容

1. **確認ダイアログ（`src/components/modal/ImportConfirmModal.tsx`）の分岐整理**
   - `activeWorkspaceId` を受け取り、`pendingImport.workspace.meta.id === activeWorkspaceId` かどうか（同一ワークスペースの上書きか、別ワークスペースの追加か）を判定する。
   - **別 ID の場合**: ローカル側の選択肢・説明文を「アクティブワークスペースの連携を解除しないローカル取り込み（例: Import locally / ローカルへインポート）」とする（同一 ID がローカル一覧に既存する場合の上書き注意は維持する）。
   - **同一 ID の場合**: 従来通り「連携を解除してローカルへ復元（Unlink and restore locally）」と「連携先へ反映（Sync to &lt;Provider&gt;）」を提示する。
2. **ローカルインポート処理（`src/stores/dataTransferStore.ts`, `src/repositories/dataTransfer.ts`）の修正**
   - `target === 'local'` のとき、`data.workspace.meta.id === activeWorkspaceId` かつ `config.mode === 'remote'` の場合のみ `options.switchToLocalMode()` を実行する。別 ID の場合はアクティブワークスペースの連携設定を変更しない。
   - `restoreImportedDataToLocal` 後に `reloadWorkspaces()` と `selectWorkspace(data.workspace.meta.id)` を行い、インポートしたワークスペースへ切り替える。
   - `collectOrphanedImages` は `reloadWorkspaces()` 後の最新ワークスペース一覧を参照する順序に整理する。
3. **リモートインポート処理（`src/repositories/dataTransfer.ts`, `src/stores/dataTransferStore.ts`）の修正**
   - `target === 'remote'` のとき、`pushImportedDataToRemote` 完了後に現在の接続設定（`byosConfig`）を引き継いだ `WorkspaceMeta` を `fragmenta_workspaces_v1` へ upsert する（既存同 ID があればメタ情報・`byosConfig` を更新、なければ追加）。
   - その後 `reloadWorkspaces()` と `selectWorkspace(nextActiveId)` を実行し、新規追加・更新したリモートワークスペースが即座に一覧表示・アクティブ化されるようにする。
4. **単体テストの追加・更新**
   - `src/repositories/dataTransfer.test.ts` および必要に応じたストア／コンポーネントテストに、リモート連携中ワークスペースからの別 ID ローカルインポート（アクティブワークスペースがリモート維持されること）と別 ID リモートインポート（`fragmenta_workspaces_v1` へ接続設定付きで登録されること）のテストを追加する。

## 完了条件

- リモート連携中のワークスペースを開いた状態で別 ID のワークスペースを「ローカルへインポート」しても、元のワークスペースの BYOS 連携が解除されず、新しいローカルワークスペースとして追加・切り替えされること。
- リモート連携中のワークスペースを開いた状態で同一 ID のワークスペースを「連携解除してローカルへ復元」した場合は、従来通り対象ワークスペースがローカル化されて上書きされること。
- リモート連携中のワークスペースを開いた状態で別 ID のワークスペースを「現在の連携先へ反映」した場合、リモート反映に加えて `fragmenta_workspaces_v1` へ接続設定付きで登録され、一覧・アクティブ状態へ反映されること。
- `ImportConfirmModal` の表示文言が「別 ID 追加」と「同一 ID 上書き・連携解除」の実態と一致していること。
- `npm test`・`npm run lint`・`npm run build` がパスすること。
