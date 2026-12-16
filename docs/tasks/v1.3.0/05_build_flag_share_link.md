# Task 05: 共有URL取得機能のビルド時オンオフフラグ追加

## 目的

個別カードへの共有 URL 取得機能（コピー UI・ショートカット）およびパーマリンク受信展開を、ビルド時環境変数で明示的に制御できるようにする。

## 要件・仕様

- **`isPublicReady()` の廃止と環境変数化**
  - `src/stores/publicReadyStore.ts` および `isPublicReady()` を廃止し、これ専用の判定ヘルパー（`src/byos/config.ts` の `canUsePublicSharingTarget`、`src/byos/remoteStorage.ts` の `GitLabStorageProvider.isPublicProject` 等、他所で未使用のもの）および関連テストもあわせて削除する。
  - ビルド時環境変数 `VITE_ENABLE_SHARE_LINK`（既定 `false`）のみで有効・無効を判定し、明示的に `true` が設定された場合のみ共有リンク機能を有効化する。
  - `src/vite-env.d.ts` および `.env.example` に `VITE_ENABLE_SHARE_LINK` を追記する。
- **無効時の挙動**
  - 共有リンクコピーボタン・ショートカット（`s`）を非表示・無効化し、URL クエリパラメータの解析およびパーマリンク自動展開も無効化する（`pendingPermalink` を生成しない）。
- **テスト整備**
  - 既定値が `false` となるため、`e2e/note-permalink.spec.ts` 等の既存パーマリンク E2E テストが `VITE_ENABLE_SHARE_LINK=true` 下で検証されるよう構成を整え、無効時（既定）の非表示・非展開もテストする。

## 完了条件

- `isPublicReady()` がコードベースから削除されていること。
- 環境変数が未設定または `false` の場合に共有 UI・ショートカットおよびパーマリンク展開が無効であり、`true` の場合のみ有効になること。
- `npm test` および `npm run build` がパスすること。
