# OAuth トークンリフレッシュの二重送信競合・強制ログアウト防止

## 概要

GitLab OAuth 2.0 PKCE 連携において、アクセストークンの有効期限切れ後に発生するリフレッシュ処理の二重送信競合および一時的エラー時の強制ログアウトを防止し、`StrictMode` や複数タブ環境でもセッションが安定して維持されるようにする。

## 現状と課題

- [useByosAuth.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/hooks/useByosAuth.ts) の `createSharedTokenResolver` は、コンポーネントのアンマウント時に `tokenResolver.invalidate()` を呼んで `inFlight` を `null` にリセットする。
- [main.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/main.tsx) の `<StrictMode>` が有効な開発環境（`npm run dev`）や、リフレッシュ完了前に再マウント・複数タブ同時起動が重なった場合、同じ古いリフレッシュトークンで `POST /oauth/token` が二重送信される。
- GitLab のリフレッシュトークンはローテーション方式（使い捨て）のため、1 本目が成功した時点で古いリフレッシュトークンが無効化され、2 本目が `invalid_grant` で失敗する。
- [authClient.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/byos/authClient.ts) の `resolveValidToken` は `refreshAccessToken` が例外を投げるとエラー種別や最新セッション状態を確認せずに `clearAuthToken()` を実行するため、1 本目が保存した新トークンごと `localStorage`（`fragmenta_byos_oauth_token_v1`）から消去されて未認証状態になる。

## 対応方針

- トークンリフレッシュの排他制御（`inFlight` 共有）を React コンポーネントのマウント寿命から切り離し、モジュールスコープ（接続設定キー／プロバイダ単位）で管理して再マウント時に進行中のリフレッシュを破棄しないようにする。
- リフレッシュ実行前に `localStorage` から最新トークンを再読込し、別リクエストや別タブで既に更新済みの有効なトークンがあれば再送信せずそれを利用する。
- [authClient.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/byos/authClient.ts) で `clearAuthToken()` を呼ぶ条件を明確な認可失効（`400` / `401` 等かつ `localStorage` 上のトークンが未更新の場合）に限定し、通信エラー等の一時的な失敗ではセッションを破棄しないようにする。
- 上記の競合・再マウント・通信エラー時の挙動を検証する単体テストを整備する。
