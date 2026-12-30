# Task 03: Web / Tauri ビルド時分離の導入

## 目的

実行時判定（`isTauriRuntime()`）によって Tauri 専用のアダプタコードや分岐・文言が Web 用 JS バンドルに残り続ける構造を改め、`vite.config.ts` の `isTauri` フラグを起点に Web ビルドから Tauri 専用コードをビルド時に除外（dead-code elimination）できるようにする。また、Task 04・Task 05 および今後の Tauri 分岐追加の共通基盤を確立する。

## 要件・仕様

- **ビルド時定数の導入と型定義**
  - `vite.config.ts` の既存 `isTauri`（`VITE_TAURI === 'true'` / `TAURI_ENV_PLATFORM` / `mode === 'tauri'`）を使い、非テストビルド時（`mode !== 'test'`）に `define: { 'import.meta.env.VITE_TAURI': JSON.stringify(isTauri ? 'true' : '') }` で静的置換する。
  - アプリコードでは `import.meta.env.VITE_TAURI === 'true'` で分岐し、`src/vite-env.d.ts` の `ImportMetaEnv` に `readonly VITE_TAURI?: string` を追加する。
  - Web ビルド（`npm run build`）では `'false'` 相当（`'' === 'true'`）、Tauri ビルド（`VITE_TAURI=true` / `TAURI_ENV_PLATFORM` 設定時）では `true` に静的置換され、バンドラの dead-code elimination が効く構成とする。
  - Vitest 単体テストでは `vi.stubEnv('VITE_TAURI', 'true')` / `vi.unstubAllEnvs()` で両分岐を切り替える（`globalThis` 未定義対策や専用 setup ファイルは不要）。
- **対象ファイルと修正方針（現行コードベース全件）**
  - `vite.config.ts` / `src/vite-env.d.ts`: ビルド時定数の定義と型宣言。
  - `src/storage/runtime.ts`: `isTauriRuntime()` を廃止し、各所の分岐をビルド時定数へ直接置換する（IPC 実行時の安全ガードは `invokeTauri()` に維持）。
  - `src/main.tsx`: Tauri 起動時の `setByosFetch(tauriFetch)`・`hydrateKvStore()` をビルド時定数で分岐し、Web ビルドから `src/storage/tauriHttp.ts` を除外する。
  - `src/storage/storeFactory.ts`: `createAppStores` の `isTauri` 引数を削除し、内部をビルド時定数分岐へ統一して Web ビルドから `TauriSnapshotStore`・`TauriImageStore` を除外する。
  - `src/storage/kvStore.ts`: `hydrateKvStore` の先頭を `if (import.meta.env.VITE_TAURI !== 'true')` に統一し、`kvStore.getItem` / `setItem` / `removeItem` の `if (tauriMode)` も `if (import.meta.env.VITE_TAURI === 'true' && tauriMode)` で明示ガードする。これにより Web ビルドで Tauri 専用 JSON 分離永続化ロジックを確実に DCE で除外し、`localStorage` 委譲のみを残す。
  - `src/storage/externalLink.ts`: `openExternalUrl` / `handleExternalLinkClick` の Tauri 分岐をビルド時定数へ置換する。
  - `src/storage/fileExport.ts`: `saveExportFile` / `saveExportFilesBatch` の Tauri 分岐をビルド時定数へ置換する。
  - `src/byos/oauthPkce.ts`: `isTauriRuntime()` 4 箇所をビルド時定数へ置換する。
  - `src/stores/byosAuthStore.ts`: `isTauriRuntime()` 2 箇所をビルド時定数へ置換する。
  - `src/domain/disclaimer.ts` / `src/components/modal/DisclaimerModal.tsx` / `src/components/modal/ByosConfigFields.tsx`: `getDisclaimerSections`・`getStorageLocalNotices` の `isDesktop` 引数を削除し、内部をビルド時定数分岐へ統一して Web ビルドからデスクトップ用文言を除外する。
- **関連単体テストの追従**
  - ビルド時定数のテスト時モック方針に従い、以下の単体テストを更新する（`tauriStorage.test.ts`・`disclaimer.test.ts` は環境フラグ引数の削除に合わせて定数スタブで Web / Tauri 両分岐を検証し、`kvStore.test.ts` の Tauri テストも `vi.stubEnv('VITE_TAURI', 'true')` を併用する）。
    - `src/byos/oauthPkce.test.ts`
    - `src/stores/byosAuthStore.test.ts`
    - `src/storage/kvStore.test.ts`
    - `src/storage/tauriStorage.test.ts`
    - `src/domain/disclaimer.test.ts`
- **E2E 検証との境界**
  - Tauri ビルドに対する E2E モック基盤は Task 04 で整備する。本タスクでは Web ビルドに対する既存 E2E が引き続き通ることと、ビルド成果物レベルで Tauri 専用コードが Web ビルドから除外されていることを検証する。

## 完了条件

- Web ビルド（`npm run build`）の `dist/` 成果物に Tauri 専用 IPC コマンド（`kv_load_all`、`snapshot_load`、`image_get`、`http_request`、`oauth_start_loopback_login`、`oauth_cancel_loopback`、`open_external_url`、`export_write_file` 等）および Tauri 専用アダプタが含まれないこと。
- Tauri ビルド（`VITE_TAURI=true npm run build`）が成功し、Tauri 専用コードが含まれていること。
- `npm test`、`npm run lint` および `npm run build` がパスすること。
- ストア層・リポジトリ層・ランタイム分岐を変更しているため、`npm run build` 後の `npx playwright test --project=blink` がパスすること。
