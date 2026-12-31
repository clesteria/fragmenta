# Task 05: Web / Tauri ビルド分離漏れの解消

## 目的

Web ビルド（`vite build`）と Tauri ビルド（`vite build --mode tauri`）の実バンドル出力に相互混入している既存実装・文言を解消し、ビルド時定数（`import.meta.env.VITE_TAURI === 'true'`）に基づくツリーシェイクで不要な環境専用コードがバンドルへ含まれない状態にする。

## 要件・仕様

- **対象 1: `ByosConfigFields.tsx` の環境分岐をツリーシェイク可能な形式へ変更**
  - 対象: `src/components/modal/ByosConfigFields.tsx`（202〜295 行目、451〜595 行目付近）
  - 現状: SolidJS の `<Show when={isTauri}>` / `<Show when={!isTauri}>` はランタイムコンポーネント呼び出しのため、ビルド時定数 `isTauri` を渡しても反対側の分岐が除去されず、Web ビルド（`workspaceBundle-*.js`）に `credentials.json` 等の Tauri 専用文言、Tauri ビルド（`workspaceBundle-*.js`）に S3 バケット `CORS` 案内等の Web 専用文言が残っている。
  - 方針: ビルド時定数による環境分岐は `<Show>` および `const isTauri` 経由ではなく、`if (import.meta.env.VITE_TAURI === 'true')` ブロック（JS 側で要素変数を組み立てる形式）で分岐する（SolidJS 2.0 コンパイラは JSX 三項演算子をメモ化して dead code elimination を阻害するため、JSX 三項演算子ではなく定数 `if` ブロックを使う）。`S3NoticeConfirmDialog` 内 6 箇所、`S3StorageFields` 内 1 箇所（`Public read URL` ブロック）、および `S3StorageFields` 内のラベル・プレースホルダーの `isTauri` 分岐も実コードに合わせて整理する。

- **対象 2: `IndexedDbSnapshotStore` / `IndexedDbImageStore` のデフォルト引数参照を除去**
  - 対象:
    - `src/repositories/byosNoteRepository.ts`（21 行目、118 行目付近）
    - `src/repositories/localNoteRepository.ts`（9〜11 行目、68〜73 行目付近）
    - `src/stores/workspacesStore.ts`（40 行目、288 行目、303 行目付近）
  - 現状: `src/storage/storeFactory.ts` では環境分岐しているが、上記 3 ファイルがデフォルト引数（`?? new IndexedDbImageStore()` / `?? new IndexedDbSnapshotStore()`）で IndexedDB 実装を直接参照しているため、Tauri ビルド（`dataTransfer-*.js`）に `fragmenta_snapshots_v1` / `fragmenta_images_v1` / `indexedDB` 実装一式が残っている。
  - 方針: デフォルト引数そのものを廃止し、`ByosNoteRepositoryOptions.imageStore`・`LocalNoteRepository` の `imageStore` および `options.snapshotStore`・`CreateWorkspacesStoreOptions.imageStore` を必須 DI にする。本番コードの全呼び出し元（`App.tsx`・`dataTransfer.ts`・`noteRepositoryStore.ts`・`byosAuthStore.ts`）はすでに明示注入済みであり、`src/repositories/`・`src/stores/` から具象ストア／`storeFactory.ts` への不要な依存をなくして環境分岐を `src/storage/storeFactory.ts` 1 箇所に閉じる。省略して呼び出している単体テスト側は明示注入へ更新する。

- **対象 3: `oauthPkce.ts` / `remoteConnect.ts` の Web リダイレクト専用セッション管理をガード**
  - 対象:
    - `src/byos/oauthPkce.ts`（25 行目、176 行目 `clearAuthToken`、185 行目 `getPendingPkceWorkspaceId` 付近）
    - `src/byos/remoteConnect.ts`（11 行目、33〜85 行目の 3 関数）
    - `src/stores/byosAuthStore.ts`（595〜600 行目の Tauri 分岐内 `clearPendingRemoteConnectDraft()` 呼び出し）
  - 現状: Web リダイレクト専用のコールバック復帰・仮接続状態管理（`sessionStorage` の `fragmenta_byos_pkce_pending_v1` / `fragmenta_pending_remote_connect_v1` 参照）が `import.meta.env.VITE_TAURI === 'true'` でガードされておらず、`byosAuthStore.ts` の Tauri 分岐からも不要な `clearPendingRemoteConnectDraft()` が呼ばれているため、Tauri ビルド（`dataTransfer-*.js`）に両キーと関連処理がバンドルされている。
  - 方針:
    - `oauthPkce.ts`: `clearAuthToken` 内の `sessionStorage.removeItem(PKCE_PENDING_KEY)`（L176）および `getPendingPkceWorkspaceId`（L185）の双方に `import.meta.env.VITE_TAURI === 'true'` のガードを追加する。
    - `byosAuthStore.ts`: Tauri 分岐（L600）から不要な `clearPendingRemoteConnectDraft()` 呼び出しを削除する。
    - `remoteConnect.ts`: `savePendingRemoteConnectDraft` / `getPendingRemoteConnectDraft` / `clearPendingRemoteConnectDraft` の入口に `if (import.meta.env.VITE_TAURI === 'true') return ...` ガードを追加する。

- **対象 4: `s3Storage.ts` の公開読み取りエラー文言を環境分岐**
  - 対象: `src/byos/s3Storage.ts`（190〜191 行目、283〜284 行目付近）
  - 現状: Tauri 版は Rust HTTP クライアント経由で CORS 制約を受けないが、公開読み取りエラー文言に Web 前提の `CORS` 表記が共通で含まれる。
  - 方針: `import.meta.env.VITE_TAURI === 'true'` で Tauri 向け文言（`CORS` を含まない表記）と分岐する。

- **スコープ外**
  - Task 03 由来の `SettingsConflictDialog` の Web ビルド混入は、Task 03 追加対応（`c612343`）で解消済み。

- **テスト**
  - `src/repositories/`・`src/stores/`・`src/byos/` の変更に伴う単体テスト（デフォルト注入・Tauri ガード・エラー文言分岐）を更新・追加する。

## 完了条件

- `vite build` および `vite build --mode tauri` の全出力チャンクを走査し、以下が確認できること:
  - Web ビルドに `credentials.json` 等の Tauri 専用文言および `SettingsConflictDialog` 関連文言が含まれないこと。
  - Tauri ビルドに `fragmenta_snapshots_v1` / `fragmenta_images_v1` / `fragmenta_byos_pkce_pending_v1` / `fragmenta_pending_remote_connect_v1`、および `ByosConfigFields.tsx`・`s3Storage.ts` 由来の `CORS` 文言が含まれないこと。
- `npm run format:check`、`npm run lint`（または `npx eslint <変更対象>`）、`npm test`、および `npm run build` がパスすること。
- `src/repositories/`・`src/stores/`・`src/byos/` のランタイム分岐を変更するため、`npm run build` 後に影響範囲の `--project=blink` E2E がパスすること。
