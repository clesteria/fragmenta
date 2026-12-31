# Task 06: `kvStore.ts` の責務分割（スキーマ変換・3-way マージの分離）

## 目的

Task 03 の XDG/dotfiles 分離・3-way マージ・破損自動復帰の追加により約 1,500 行へ肥大化した `src/storage/kvStore.ts` から、モジュール状態に依存しないスキーマ変換ロジックと 3-way マージ／外部変更反映ロジックを独立モジュールへ分離する。あわせて、競合・外部変更イベントの型定義を実態に合ったモジュールへ移動し、実行時挙動および Web ビルドでのツリーシェイク（Tauri 専用コードの完全除去）を維持したまま責務境界・保守性・テスト容易性を明確にする。

## 要件・仕様

- **1. 3 モジュールへの責務分割（一方向依存）**
  - 依存方向は `src/storage/kvStore.ts` → `src/storage/settingsMerge.ts` → `src/storage/settingsSchema.ts` の一方向とし、循環依存を作らない。
  - **`src/storage/settingsSchema.ts`（新規・純粋関数／型／定数）**
    - 対象責務:
      - `settings.json` / `state.json` / `credentials.json` 用の型定義（`StructuredSettingsFile`, `StructuredStateFile`, `StructuredWorkspaceEntry`, `SharedPreferences`, `WorkspaceLocalState`, `CredentialsEnvelope`, `WorkspaceCredentialSecrets`）
      - 永続化キー定数（`WORKSPACES_KEY`, `ACTIVE_WORKSPACE_KEY`, `THEME_KEY`, `LOCALE_KEY`, `WORKSPACE_PREFS_PREFIX`, `WORKSPACE_PREFS_SUFFIX`, `CREDENTIAL_KEYS`）および許可フィールド定数（`WORKSPACE_DEF_FIELDS`, `SHARED_PREF_FIELDS`, `LOCAL_PREF_FIELDS`, `GITLAB_PUBLIC_CONFIG_FIELDS`, `S3_PUBLIC_CONFIG_FIELDS`）
      - JSON ユーティリティ（`isPlainObject`, `tryParseJson`, `safeParseJsonObject`, `deepClone`, `stableStringify`, `deepEqual`）
      - 正規化・フォーマット・サニタイズ（`formatSettingsJson`, `formatStateJson`, `workspacePrefsKey`, `parseWorkspacePrefsKey`, `buildDefaultSyncFilePath`, `sanitizePublicByosConfig`, `extractSharedPreferences`, `orderWorkspaceEntry`, `buildWorkspaceEntry`, `isRemoteWorkspace`, `normalizeWorkspaceEntry`, `normalizeSettingsObject`, `isLegacyFlatSettings`）
      - 永続化分割・ハイドレート変換（`splitForPersistence`, `parseWorkspaceSecrets`, `hydrateStructuredWorkspaceToRuntime`, `hydrateLegacyFlatState`, `hydrateStructuredState`）
    - モジュールグローバル状態・トップレベル副作用を持たない。
  - **`src/storage/settingsMerge.ts`（新規・状態非依存の調停ロジック）**
    - 対象責務:
      - 競合・外部変更イベントの公開型（`SettingsConflictChoice`, `SettingsWorkspaceConflict`, `ExternalSettingsAppliedEvent`）
      - ワークスペース定義の差分判定・インデックス化（`getWorkspaceDefChangedFields`, `indexWorkspacesById`）
      - ディスクエントリのインメモリ `Map` 反映（`applyDiskWorkspaceToMemory`）
      - 起動時破損からの自動復帰適用（`applyInitialSettingsAfterBootCorruption`）
      - `settings.json` の 3-way マージと外部変更反映・書き出し判定（現行 `mergeAndPersistSettings` のコア処理）
    - `memoryMap`・`baselineSettings`・`setBaselineSettings`・`settingsCorrupted`・`setSettingsCorrupted`・`conflictResolver`・`readSettings`・`saveSettings`・テーマミラー関数・`emitExternalApplied` 等の依存は引数（コンテキストオブジェクト）経由で受け取り、`kvStore.ts` のモジュール変数へ直接依存しない。
    - モジュールグローバル状態・トップレベル副作用を持たない。
  - **`src/storage/kvStore.ts`（既存・KV ファサード／状態・キュー管理）**
    - 対象責務:
      - 汎用 KV ファサードおよびバックエンド関連型・API（`KvLoadPayload`, `KvBackend`, `KvStorageLike`, `defaultTauriBackend`, `kvStore`, `hydrateKvStore`, `flushKvStore`, `resetKvStoreForTest`）
      - 内部状態（`memoryMap`・`baselineSettings`・`settingsCorrupted`・`conflictResolver`・リスナー集合・書き込みキュー状態）と密結合する制御関数（`reloadSettingsFromDisk`, `isSettingsFileCorrupted`, `setSettingsConflictResolver`, `onSettingsCorruption`, `onExternalSettingsApplied`, `setSettingsCorrupted`, `emitExternalApplied`）
      - モジュール状態（`tauriMode`, `hydrated`, `backend`, `memoryMap`, `baselineSettings`, `settingsCorrupted`, `conflictResolver`, リスナー集合, `*WriteChain` / `*Dirty` / `*FlushScheduled`, `reloadInFlight`）
      - マイクロタスクによる直列化書き込みキュー（`scheduleSettingsFlush`, `scheduleStateFlush`, `scheduleCredentialsFlush`, `schedulePersistForKey`）
      - `localStorage` へのテーマミラー同期（`THEME_MIRROR_KEYS`, `mirrorThemeKeyToLocalStorage`）
      - テストでの状態検証用ゲッター（`isKvStoreHydrated`, `isKvStoreTauriMode` — `kvStore.test.ts` の状態確認で使用しているため維持する）
    - `SettingsConflictChoice`・`SettingsWorkspaceConflict`・`ExternalSettingsAppliedEvent` は `kvStore.ts` から再エクスポートしない。
  - **呼び出し元の import 更新**
    - `src/App.tsx`: `SettingsConflictChoice`・`SettingsWorkspaceConflict` の型 import を `./storage/settingsMerge` へ変更する。
    - `src/components/modal/SettingsConflictDialog.tsx`: `SettingsConflictChoice`・`SettingsWorkspaceConflict` の型 import を `../../storage/settingsMerge` へ変更し、汎用 KV ストアへの型依存を解消する。
    - `src/storage/kvStore.test.ts`: `ExternalSettingsAppliedEvent` 等の型 import を `./settingsMerge` へ変更する。

- **2. アーキテクチャ規約・ビルド分離の維持**
  - `src/storage/settingsSchema.ts`・`src/storage/settingsMerge.ts` は `src/storage/` の純粋 TypeScript 層として維持し、`solid-js`・`@solidjs/*`・UI コンポーネント・ストアを import しない。
  - `kvStore.ts` から `settingsSchema.ts`・`settingsMerge.ts` への参照はすべて `import.meta.env.VITE_TAURI === 'true'` 分岐配下の関数内に留め、`kvStore.ts` のトップレベル評価（`THEME_MIRROR_KEYS` の初期化等）からは参照しない。あわせて、`settingsSchema.ts` / `settingsMerge.ts` のトップレベルに副作用と判定される式を残さず、Web ビルド（`vite build`）時に Rollup のツリーシェイクで両モジュールが完全に除去される状態を維持する。

- **3. テスト**
  - 既存の `src/storage/kvStore.test.ts` がすべてパスし、挙動の回帰がないことを確認する。
  - 分岐カバレッジを確認し、`settingsSchema.ts` / `settingsMerge.ts` へ切り出した純粋関数に既存テスト未カバーの境界ケースがあれば、対応する単体テスト（`settingsSchema.test.ts` / `settingsMerge.test.ts`）を追加して分岐カバレッジを低下させない。

## 完了条件

- `src/storage/kvStore.ts` からスキーマ変換が `src/storage/settingsSchema.ts`、3-way マージ／外部変更反映と関連公開型が `src/storage/settingsMerge.ts` へ分離され、依存方向が一方向（`kvStore.ts` → `settingsMerge.ts` → `settingsSchema.ts`）であること。
- `App.tsx`・`SettingsConflictDialog.tsx`・`kvStore.test.ts` が競合・外部変更イベント型を `settingsMerge.ts` から直接 import し、`kvStore.ts` から不要な型再エクスポートが除かれていること。
- 既存の `kvStore` / `hydrateKvStore` 等の実行時挙動に回帰がないこと。
- `vite build` の全出力チャンクを走査し、`settingsSchema.ts` / `settingsMerge.ts` 由来の Tauri 専用コード・キー（`kv_load_all`, `workspaceSecrets`, `localWorkspaces` 等）が Web ビルドへ混入していないこと。
- `npm run format:check`、`npm run lint`、`npm test`、および `npm run build` がパスすること。
- `src/storage/` の永続化・同期レイヤを変更するため、`npm run build` 後に `npx playwright test e2e/tauri-smoke.spec.ts e2e/bulk-and-workspaces.spec.ts --project=blink` がパスすること。
