# 付箋 UUID パーマリンク共有と公開 Ready 判定

## 概要

サイト全体が外部公開可能な状態（ビルド時の公開 BYOS 設定と一致して連携済み、かつ S3 の `s3PublicUrl` 指定済みまたは GitLab リポジトリが `public`）において、付箋の `id`（UUID）とワークスペース識別子を用いたパーマリンクで特定の付箋を直接開けるようにする。

> [!NOTE]
> 公開配信・リードオンリー状態における保存先境界、権限判定および閲覧時の操作抑止・表示仕様は [readonly_and_public_delivery_state.md](./readonly_and_public_delivery_state.md) を前提とする。

## 現状と課題

- 公開配信用のビルド時環境変数（`VITE_STORAGE_MODE`・`VITE_STORAGE_PROVIDER`・`VITE_GITLAB_*`・`VITE_S3_PUBLIC_URL` 等）は [src/byos/config.ts](../../src/byos/config.ts) および [src/vite-env.d.ts](../../src/vite-env.d.ts) に定義されており、[src/byos/s3Storage.ts](../../src/byos/s3Storage.ts) では `s3PublicUrl` による未認証 GET が利用できる。また、GitLab OAuth PKCE コールバックの URL クリーンアップ処理（[src/byos/oauthPkce.ts](../../src/byos/oauthPkce.ts)）は OAuth 用パラメータのみを除去し、他のクエリパラメータと `window.location.hash` を保持する。
- 一方、パーマリンク実現に向けて以下の要素が未実装・未整理となっている。
  - **公開 Ready 判定**: ビルド時公開設定（`VITE_S3_PUBLIC_URL` / `VITE_GITLAB_PROJECT_ID`）と現在のアクティブ保存先の一致確認、および [src/byos/remoteStorage.ts](../../src/byos/remoteStorage.ts) 等での GitLab リポジトリ `visibility === 'public'` 確認。
  - **URL ルーティングと画面同期**: 完全静的 SPA（`base: './'`）向けの URL 形式（クエリまたはハッシュ）の決定、初期表示時のワークスペース切り替え・付箋詳細モーダル直開き、モーダル開閉（ブラウザバック含む）との双方向同期。
  - **未同期・異常系 UX**: ローカル蓄積状態（`hasPendingChanges`）で未同期の付箋に対する共有可否／注意表示、存在しないワークスペース・付箋 ID 指定時のフォールバック表示、および既存の連結機能（`next_note_ids`）との使い分け。

## 対応方針

- [readonly_and_public_delivery_state.md](./readonly_and_public_delivery_state.md) で定義される公開状態判定を基盤とし、S3（`s3PublicUrl` 有効）および GitLab（公開リポジトリ判定）の公開 Ready 条件を確定する。
- `base: './'` 環境で安全に機能する URL パラメータ規約（ワークスペース識別子 + 付箋 UUID）と、`history.replaceState` / `pushState`・`popstate` を用いたディープリンク／モーダル状態同期の仕様を策定して実装する。
- 未同期付箋の共有抑止または警告表示、および存在しないワークスペース／付箋 ID へのアクセス時のフォールバック通知を整備し、単体テストと E2E テストで検証する。
