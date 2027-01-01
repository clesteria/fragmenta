# Task 02: `byosNoteRepository.ts` の責務分割（挙動変更なし）

## 目的

949 行に達している `src/repositories/byosNoteRepository.ts` から、画像同期・キャッシュ・クリーンアップ責務および Push 同期実行・リカバリ責務を分離し、`ByosNoteRepository` を状態管理・公開契約のファサードとして見通しよく保つ。後続の Task 03（`workspace_meta_reload_loop` 修正）を狭い範囲・安全な前提で実施できる状態に整える。

## 不変条件

- `ByosNoteRepository` クラスおよび `ByosNoteRepositoryOptions` の公開インターフェース・振る舞い（リビジョン管理、競合検知、`pushQueue` 直列化、修復警告、部分同期エラー）を維持する。
- 切り出し先モジュールは `src/repositories/` 配下の内部モジュールとして配置し、`src/repositories/index.ts` の公開エクスポート契約を変更しない。また、UI ランタイム（`solid-js` / `@solidjs/*`）へ依存しない純粋な TypeScript 層として維持する。
- 挙動変更（特に `pullAndOverwriteSnapshot()` の `onRemoteWorkspaceMeta` 通知順序や `loadFromLocalCache()` の動作）を本タスクに混ぜない。

## 非対象・決定済みトレードオフ

- `pullAndOverwriteSnapshot()` でのローカル・リモート `workspace` メタ二重通知の修正は本タスクに含めない（Task 03 で実施）。
- `CardChainFocusModal.tsx`・`TopActionBar.tsx`・`notesStore.ts` の分割は本タスクに含めない（[split_large_core_modules.md](../../backlog/split_large_core_modules.md) で管理）。
- 既存テスト（`src/repositories/byosNoteRepository.test.ts`）のテストケース意図・アサーション内容を変更しない。

## 要件・仕様

- **分割構成（一方向依存）**
  - 具体的な行数目標ではなく、適切な責務粒度での分離（結果として `byosNoteRepository.ts` の見通しが改善される状態）を第一目的とする。リポジトリの分割・命名基準（`src/storage/kvStore.ts` → `settingsSchema.ts` / `settingsMerge.ts` と同様に、`*Helpers` のような汎用名を使わず責務を直接表す名詞句で命名する）に合わせ、一方向依存（`byosNoteRepository.ts` → `byosImageSync.ts` / `byosPushSync.ts`）で以下の 2 モジュールを `src/repositories/` 内に切り出す。
    - **`src/repositories/byosImageSync.ts`（新規・画像同期・キャッシュ・クリーンアップ）**:
      - 画像ステージングロールバック・孤立画像クリーンアップ・関連画像差分計算（`rollbackStagedRemoteImages` / `cleanupOrphanedLocalImages` 相当）
      - リモート画像取得・ローカル保存・保護画像を考慮した LRU 退避（`getImageBlob` 相当）
    - **`src/repositories/byosPushSync.ts`（新規・Push 同期計画・実行・リカバリ）**:
      - Push 時のバッチアクション構築・削除候補画像 ID 計算・部分失敗時（`RemotePartialSyncError`）のリカバリスナップショット／`pendingRemoteDeleteImageIds` 構築などの純粋補助ロジック
      - 非同期 I/O を伴う画像アップロード対象抽出（`imageStore.get` / `blobToBase64`、欠損画像スキップ）、`commitBatch` 実行前の `stagedRemoteImageIds` 永続化、`commitBatch` 実行および競合・部分失敗の分岐処理（`executePushPendingChanges` 相当）
      - `currentRevision` / `currentEtag` / `pendingChanges` / `localMutationGeneration` 等の状態フィールド更新は、`ByosNoteRepository` 側で戻り値を受けて反映する等、状態所有権の境界を明確にする
  - **`src/repositories/byosNoteRepository.ts`（既存・状態管理と公開 API ファサード）**: 状態フィールド・公開メソッド（`loadFromLocalCache`、`syncFromRemote`、`checkRemoteUpdate`、`pullAndOverwriteSnapshot`、`pushPendingChanges` の `pushQueue` 直列化、CRUD・バルク操作委譲）のファサードに集中させる（後続 Task 03 の変更対象である `pullAndOverwriteSnapshot()` は本ファイルに残す）。
- **新設モジュールの単体テスト**
  - 既存の `src/repositories/byosNoteRepository.test.ts` は変更せず結合・ファサードの回帰検証として維持したうえで、新設する各モジュールに対応する `*.test.ts` を追加する。
  - 各単体テストでは、切り出した責務の契約・順序制約・境界条件（`commitBatch` 前の `stagedRemoteImageIds` 永続化、欠損画像スキップ、`RemotePartialSyncError` 後の `pendingRemoteDeleteImageIds` マージ、保護画像の削除・退避抑止、LRU 退避失敗時の非伝播等）を直接アサートする。
- **挙動変更禁止**
  - リモート通信回数・アクション順序・スナップショット保存タイミング（特に `commitBatch` 前の `stagedRemoteImageIds` 保存）・エラー型（`RemoteConflictError` / `RemotePartialSyncError` / `RemoteAuthError` / 未認証・ノート未検出時の `createLocalizedError`）を同一に保つ。

## 完了条件

- 上記「要件・仕様」の全責務が一方向依存（`byosNoteRepository.ts` → `byosImageSync.ts` / `byosPushSync.ts`）で分離され、`byosNoteRepository.ts` が状態・公開 API のファサードとして整理されていること（特定の数値目標は設けない）。
- 新設した各モジュールに対応する `*.test.ts`（`byosImageSync.test.ts` / `byosPushSync.test.ts`）が追加され、切り出した責務の契約・順序制約・境界条件が直接アサートされていること。
- 完了報告時に、移動した責務・維持した公開契約と実装箇所・検証手段の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- リポジトリ層の変更を含むため、`npm run build` 後に対象範囲の `npx playwright test e2e/byos-mock.spec.ts e2e/byos-recovery-and-images.spec.ts --project=blink` がパスすること。
