# Task 02: 散在する Web / Tauri プラットフォーム分岐の境界モジュール集約

## 目的

UI・ストア・BYOS・フックの各所に散在・重複している `import.meta.env.VITE_TAURI === 'true'` の条件分岐（S3 互換ストレージのプラットフォームポリシー、OAuth / 仮接続フロー分岐、公開閲覧認証導線）をプラットフォーム境界モジュールへ集約する。Web / Tauri 双方のバンドル分離を維持したまま、変更時の確認漏れや重複実装を解消する。

## 不変条件

- Web 版・Tauri 版それぞれの実行時挙動、および画面上の表記（ラベル・プレースホルダー・エラー文言・注意書き）に機能変更や回帰を起こさない。
- `src/byos/` 配下の新設・変更モジュールは `AGENTS.md` の純粋 TypeScript 層規約（`solid-js`・`@solidjs/*`・UI コンポーネント・ストア・フックの import 禁止）を厳守する。
- Web ビルド（`npm run check:web-bundle`）および Tauri ビルド（`npm run check:tauri-bundle`）の双方で禁止トークンの相互混入が 0 件であること（Rollup / Rolldown の dead-code elimination を維持する）。
- Vitest（`mode === 'test'`）で `vi.stubEnv('VITE_TAURI', 'true')` により同一プロセス内で Web / Tauri 双方の分岐をテストできる構造を維持する（モジュールトップレベルで `const IS_TAURI = import.meta.env.VITE_TAURI === 'true'` のように評価結果を固定しない）。

## 非対象・決定済みトレードオフ

- `vite.config.ts` での仮想モジュールや `resolve.alias` によるビルド時ファイル差し替えは導入しない（`tsc -b`・Vitest の `vi.stubEnv` との整合コストを避け、既存の `define` 静的置換＋境界モジュール内 `import.meta.env.VITE_TAURI === 'true'` 方式を維持する）。
- すでに単一ファイル内でプラットフォーム境界として完結しているモジュール（`src/storage/storeFactory.ts`・`src/storage/kvStore.ts`・`src/storage/fileExport.ts`・`src/storage/externalLink.ts`・`src/domain/disclaimer.ts`・`src/main.tsx`）の無理な再配置・抽象化は行わない。
- 汎用的な `isTauriPlatform(): boolean` ヘルパー関数は作成しない（モジュールを跨ぐ真偽値関数呼び出しではバンドラが dead branch を畳み込めず、Web / Tauri 禁止トークンの相互混入原因になるため）。`shouldHandleRedirectAuthCallback()`・`getS3FieldPresentation()`・`supportsS3PublicUrl()` のように、禁止トークンを含まない範囲に限定したポリシー関数化のみを許容する。
- SolidJS 2.0 コンパイラの制約により、`src/components/modal/ByosConfigFields.tsx` の `S3NoticeConfirmDialog` で禁止トークン（`credentials.json` / `CORS`）を含む JSX 要素を組み立てる箇所は、ビルド時定数 `if (import.meta.env.VITE_TAURI === 'true')` による静的除去を優先する。

## 要件・仕様

- **1. `src/byos/platformPolicy.ts`（新設・純粋 TS 層）へのプラットフォームポリシー集約**
  - S3 互換ストレージおよび公開閲覧認証に関する Web / Tauri 差分を以下の関数群として 1 モジュールへ集約し、各関数内部でのみ `import.meta.env.VITE_TAURI === 'true'` を判定する。`src/byos/index.ts` からも必要なシンボルをエクスポートする。
  - `src/byos/config.ts` との循環依存を防ぐため、`platformPolicy.ts` は `config.ts` のランタイム実装を import せず、型（`import type { ByosConfig }`）のみを参照する。
  - `normalizeS3ConfigForPlatform(config: ByosConfig): ByosConfig`
    - Tauri + `provider === 's3'` のときは `s3PublicUrl: ''` に正規化して返す。それ以外は `config` をそのまま返す。
  - `supportsS3PublicUrl(): boolean`
    - Web は `true`、Tauri は `false` を返す。`validateByosUrl` の呼び出し責務は `config.ts` / `ByosConfigFields.tsx` 側に残す。
  - `buildS3LogoutConfigPatch(provider: ByosConfig['provider']): Partial<ByosConfig>`
    - Tauri + `provider === 's3'` は `{ mode: 'local', s3AccessKeyId: '', s3SecretAccessKey: '' }` を返す。それ以外（Web + `provider === 's3'` および `provider !== 's3'`）は `{ s3AccessKeyId: '', s3SecretAccessKey: '' }` を返す。
  - `buildS3PublicAccessError(cause: unknown): Error`
    - S3 未認証公開データアクセス失敗時のローカライズ済みエラーを生成する。Tauri は `CORS` 表記を含まない文言、Web は `CORS` 表記を含む文言を返す（Tauri バンドルへ `CORS` トークンを混入させない）。
  - `getS3FieldPresentation(): S3FieldPresentation`
    - `S3StorageFields` 用の表示設定（`showPublicReadUrl`, `accessKeyLabel`, `accessKeyPlaceholder`, `secretKeyLabel`, `unsetAuthStatusLabel`）を返す。
  - `supportsPublicReadOnlyAuthModal(): boolean`
    - Web は `true`、Tauri は `false` を返す。
  - `shouldHandleRedirectAuthCallback(): boolean`
    - Web は `true`、Tauri は `false` を返す。

- **2. BYOS・ストア・UI・フック呼び出し側の重複 `VITE_TAURI` 分岐を解消**
  - `src/byos/config.ts`: `sanitizeByosConfigForSave` 内の `s3PublicUrl` 分岐を `!supportsS3PublicUrl() && provider === 's3'` ガードへ置換する（現行の `provider === 's3'` 限定スキップ挙動を維持し、`validateByosUrl` の呼び出しは `config.ts` 側に残す）。
  - `src/byos/s3Storage.ts`: `pullRawFile`・`pullBinaryFile` の 2 箇所に重複している公開データアクセス失敗エラー生成を `buildS3PublicAccessError(err)` へ統一する。
  - `src/stores/byosAuthStore.ts`:
    - `handleSaveByosConfig` の `s3PublicUrl` クリアを `normalizeS3ConfigForPlatform(nextConfig)` へ置換する。
    - `logout` は既存の `if (config.provider === 's3')` ガードを維持したまま、S3 設定クリアパッチを `buildS3LogoutConfigPatch(config.provider)` へ置換する。
    - `onSettled` の初回 OAuth リダイレクトコールバック処理を `shouldHandleRedirectAuthCallback()` ガードへ置換する（`remoteConnect.ts` / `oauthPkce.ts` 側の静的 `VITE_TAURI` ガードにより、Tauri バンドルへ `fragmenta_byos_pkce_pending_v1` / `fragmenta_pending_remote_connect_v1` が混入しない状態を維持する）。
    - `connectRemoteWorkspaceById` の GitLab OAuth 開始分岐を整理する: `savePendingRemoteConnectDraft(draft)` が Tauri ビルドで no-op に畳み込まれる契約と、`client.startLogin(config)` が Tauri では `OAuthToken` を返し Web では `void`（リダイレクト）を返す統一契約を用いて、ストア内の直接 `VITE_TAURI` 分岐を除去する。
  - `src/components/modal/WorkspaceRemoteModal.tsx`:
    - `buildValidatedPayload` の `s3PublicUrl` クリアを `normalizeS3ConfigForPlatform` へ、`onLogout` のパッチ生成を `buildS3LogoutConfigPatch` へ置換し、本ファイル内の `VITE_TAURI` 分岐を 0 箇所にする。
  - `src/components/modal/ByosConfigFields.tsx`:
    - `validateByosConfigUrls` の `s3PublicUrl` 検証ガードを `if (supportsS3PublicUrl())` へ置換する（現行の Web のみ検証する挙動を維持）。
    - `S3StorageFields` のラベル・プレースホルダー・`Public read URL` 表示判定を `getS3FieldPresentation()` へ置換する。
    - `S3NoticeConfirmDialog` は `credentials.json` / `CORS` の静的除去を維持するため、ビルド時定数 `if (import.meta.env.VITE_TAURI === 'true')` 分岐のまま維持する。
  - `src/hooks/useWorkspaceOverlayFlows.ts`:
    - `openStorageOrAuthSettings` の `isTauri` 既定値フォールバックを `!supportsPublicReadOnlyAuthModal()` へ置換する（単体テスト用の `isTauri?: boolean` 引数は互換維持する）。

- **プラットフォーム境界の振る舞いマトリクス**

| 境界 API / 対象                               | Web (`VITE_TAURI !== 'true'`)                                    | Tauri (`VITE_TAURI === 'true'`)                                                                |
| --------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `normalizeS3ConfigForPlatform`                | `config` をそのまま返す                                          | `provider === 's3'` のみ `s3PublicUrl: ''` に正規化                                            |
| `supportsS3PublicUrl`                         | `true`（`validateByosUrl` で検証・正規化）                       | `false`（`config.ts` は `provider === 's3'` のみ `''`、`ByosConfigFields.tsx` は検証スキップ） |
| `buildS3LogoutConfigPatch('s3')`              | `{ s3AccessKeyId: '', s3SecretAccessKey: '' }`                   | `{ mode: 'local', s3AccessKeyId: '', s3SecretAccessKey: '' }`                                  |
| `buildS3LogoutConfigPatch`（`!== 's3'`）      | `{ s3AccessKeyId: '', s3SecretAccessKey: '' }`                   | `{ s3AccessKeyId: '', s3SecretAccessKey: '' }`                                                 |
| `buildS3PublicAccessError`                    | `Public Read / CORS` 表記ありのエラー                            | `CORS` 表記を含まないエラー                                                                    |
| `getS3FieldPresentation`                      | `showPublicReadUrl: true`、`edit only` / `public read-only` 表記 | `showPublicReadUrl: false`、`keys required` 表記                                               |
| `supportsPublicReadOnlyAuthModal`             | `true`（`isReadOnly` 時に `PublicAuthModal` を開く）             | `false`（常に `WorkspaceModal` 経路）                                                          |
| `shouldHandleRedirectAuthCallback`            | `true`（初回マウント時にリダイレクトコールバック処理）           | `false`（スキップ）                                                                            |
| `connectRemoteWorkspaceById`（GitLab 未認証） | 仮接続ドラフトを保存しリダイレクト開始 → `'redirecting'`         | ループバックログイン完了トークンで存在確認・接続完了 → `'connected'`（未存在時はエラー）       |

- **3. 単体テスト**
  - `src/byos/platformPolicy.test.ts`（新設）で上記マトリクスの全関数について Web / Tauri（`vi.stubEnv('VITE_TAURI', 'true')`）双方の挙動を検証する。
  - 既存の `byosAuthStore.test.ts`・`s3Storage.test.ts`・`config.test.ts`・`remoteConnect.test.ts`・`oauthPkce.test.ts`・`useWorkspaceOverlayFlows.test.ts` がすべてパスすることを確認する。

## 完了条件

- `src/stores/byosAuthStore.ts`・`src/components/modal/WorkspaceRemoteModal.tsx`・`src/hooks/useWorkspaceOverlayFlows.ts`・`src/byos/config.ts`・`src/byos/s3Storage.ts` から生の `import.meta.env.VITE_TAURI` 条件分岐が解消されていること。
- `src/components/modal/ByosConfigFields.tsx` 内の `import.meta.env.VITE_TAURI` 分岐が `S3NoticeConfirmDialog` の 1 箇所のみになっていること。
- 完了報告時に、要件・マトリクス行と実装箇所・テストケースの対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run check:tauri-bundle` がパスすること。
- `src/stores/`・`src/byos/`・`src/hooks/` の結合面を変更するため、`npm run build` および `npm run check:tauri-bundle`（`dist-tauri` 生成）後に `npx playwright test e2e/tauri-smoke.spec.ts e2e/tauri-s3.spec.ts e2e/bulk-and-workspaces.spec.ts e2e/byos-mock.spec.ts e2e/readonly-delivery.spec.ts --project=blink` がパスすること。
