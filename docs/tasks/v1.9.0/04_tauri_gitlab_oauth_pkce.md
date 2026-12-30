# Task 04: Tauri デスクトップ向け GitLab OAuth PKCE 認証フロー対応

## 目的

Tauri デスクトップ版でも GitLab BYOS 連携を利用できるよう、ループバック一時サーバーとシステムブラウザ起動を用いた OAuth PKCE 認証フローを実装する。

## 要件・仕様

- **ループバック一時サーバーによる認可コード受け取り**
  - GitLab の OAuth Application は Redirect URI のポート番号まで完全一致を要求するため、固定ポート **`http://127.0.0.1:49371/callback`** を既定値として採用する。
  - 待ち受けは `127.0.0.1` のループバック内のみに限定する（ルーターのポート開放は不要）。
  - 認証開始時のみ Rust 側でループバック待ち受けを一時起動し、Task 01 で導入したシステム標準ブラウザ起動の仕組みを使って GitLab 認可ページを開く。
  - `state` および PKCE（`code_verifier` / `code_challenge`）の検証を行い、認可コードを受け取ったら待ち受けサーバーを速やかに終了する。
  - タイムアウトやユーザーキャンセル時にも待ち受けソケットを確実に解放し、ポートの残留を防ぐ。待ち受け中に再度ログインが開始された場合も、既存の待ち受けソケットを解放してから再起動する。
  - ブラウザ側へ返すコールバック完了画面にはシンプルな案内 HTML（認証完了／失敗とウィンドウを閉じてよい旨）のみを表示し、トークンや認可コードを含めない。
- **トークン交換・リフレッシュ・非同期完了フローの連携**
  - Task 03 で導入した Rust 経由 HTTP トランスポートを利用し、[src/byos/oauthPkce.ts](../../../src/byos/oauthPkce.ts) および [src/byos/authClient.ts](../../../src/byos/authClient.ts) の契約に沿ってトークン交換・リフレッシュを行う。
  - [src/byos/oauthPkce.ts](../../../src/byos/oauthPkce.ts) の `getRedirectUri()` を実行環境に応じて差し替え（Web 版は `window.location.origin + pathname`、Tauri 版は `http://127.0.0.1:49371/callback`）、[src/components/modal/ByosConfigFields.tsx](../../../src/components/modal/ByosConfigFields.tsx) の登録用 URL 表示・`startPkceLogin`・`refreshAccessToken()` が一貫して同じ `redirect_uri` を参照する構成にする。
  - Web 版のページ遷移＋再読込後のコールバック処理と異なり、Tauri 版はアプリウィンドウを遷移させずに非同期で完了するため、[src/stores/byosAuthStore.ts](../../../src/stores/byosAuthStore.ts) の通常ログイン（`handleLogin`）と ID 指定接続（`connectRemoteWorkspaceById`）双方の完了経路を接続する。
  - Web 版の同一オリジンリダイレクト前提の OAuth フローを壊さないよう、認証トリガー／コールバック取得部分のみ環境別に差し替える。
- **設定・ドキュメントの同期**
  - GitLab 側 OAuth アプリケーションの Redirect URI 登録要件（`http://127.0.0.1:49371/callback`）を [docs/design_spec.md](../../../docs/design_spec.md) 等に明記する。
  - 1.9.0 では macOS の未署名ビルド（`.app`）で外部ブラウザ起動およびループバック受け取りの機能確認を行う。Linux / Windows の実機動作確認は 1.9.1 以降に分離し、1.9.0 時点では 3 OS のリリースビルドを CI（`.github/workflows/desktop-release.yml`）で生成できる状態までを目標とする。

## 完了条件

- Tauri 実行時に、システムブラウザ経由で GitLab OAuth PKCE 認可を完了し、ワークスペースの同期・トークンリフレッシュが動作すること。
- 認証完了・失敗・キャンセル・タイムアウトのいずれでもループバック待ち受けが確実に終了すること。
- Web 版の GitLab OAuth PKCE 認証フローに影響がないこと。
- `npm test` および `npm run build` がパスすること。
- BYOS 認証・ストア層の結合面を変更した場合は、対象範囲の `--project=blink` E2E がパスすること。
