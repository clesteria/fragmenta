# 付箋 UUID パーマリンク共有と公開 Ready 判定

## 概要

サイト全体が外部公開可能な状態（ビルド時の公開 BYOS 設定と一致して連携済み、かつ S3 の `s3PublicUrl` 指定済みまたは GitLab リポジトリが `public`）において、付箋の `id`（UUID）とワークスペース識別子を用いたパーマリンクで特定の付箋を直接開けるようにする機能。

## 現状と前提

- 公開配信用のビルド時環境変数（`VITE_STORAGE_MODE`・`VITE_STORAGE_PROVIDER`・`VITE_GITLAB_*`・`VITE_S3_PUBLIC_URL` 等）は [src/byos/config.ts](../../../src/byos/config.ts) および [src/vite-env.d.ts](../../../src/vite-env.d.ts) に定義されており、[src/byos/s3Storage.ts](../../../src/byos/s3Storage.ts) では `s3PublicUrl` による未認証 GET が利用できる。
- GitLab OAuth PKCE コールバックの URL クリーンアップ処理（[src/byos/oauthPkce.ts](../../../src/byos/oauthPkce.ts) の `handlePkceCallback` 内 `cleanUrl`）は、`code`・`state`・`error`・`error_description` のみを除去し、その他のクエリパラメータおよび `window.location.hash` を保持したまま `history.replaceState` を行う。
- 一方、URL クエリ／ハッシュの読み取りおよびワークスペース選択・付箋詳細モーダル開閉と URL の同期を行うルーティング機構は未実装。

## 検討メモ・課題

- **保留理由**:
  - 公開 Ready 状態の厳密な判定条件（ビルド時環境変数 `VITE_S3_PUBLIC_URL` / `VITE_GITLAB_PROJECT_ID` とローカルに保存されたアクティブ保存先との一致確認、および [src/byos/remoteStorage.ts](../../../src/byos/remoteStorage.ts) 等での GitLab リポジトリ `visibility === 'public'` 確認タイミング）の設計が未確定。
  - ローカル蓄積型の同期仕様（`hasPendingChanges`）により、未同期の付箋に対するパーマリンク共有可否や注意表示の UX を詰める必要がある。
  - 完全静的 SPA（`base: './'`）向けの URL 形式（ハッシュまたはクエリ）、初期表示時のディープリンク解決、ワークスペース切り替えやモーダル開閉（ブラウザバック含む）に伴う URL 同期仕様の整理が別途必要。
  - 存在しないワークスペース／付箋 ID が指定された場合のフォールバック表示や、既存の連結機能（`next_note_ids`）との使い分けも検討余地がある。
- **再検討の条件**:
  - 公開ナレッジベースとしての運用ニーズが高まり、上記の公開 Ready 判定条件・未同期付箋の扱い・URL 設計（クエリ／ハッシュ規約）の方針が固まった段階。
