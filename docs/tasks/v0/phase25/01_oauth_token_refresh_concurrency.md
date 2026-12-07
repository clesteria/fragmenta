# Task 01: OAuth トークンリフレッシュの二重送信競合・強制ログアウト防止

## 目的

GitLab OAuth 2.0 PKCE 連携において、アクセストークン有効期限切れ後のリフレッシュ処理が二重送信されて `invalid_grant` で失敗し、有効なセッションまで消去される問題を解消する。`<StrictMode>` や再マウント、複数タブ環境でもセッションが安定して維持されるようにする。

## 要件・仕様

- **リフレッシュ排他制御のコンポーネント寿命からの分離（[src/hooks/useByosAuth.ts](../../../../src/hooks/useByosAuth.ts)）**
  - `createSharedTokenResolver` の `inFlight` 共有を React コンポーネントのマウント寿命から切り離し、接続設定キー／プロバイダ単位のモジュールスコープで管理する。
  - アンマウント時のクリーンアップで進行中のリフレッシュPromiseを破棄（`invalidate()`）しないようにする。
- **最新トークンの再読込による重複リフレッシュ抑止（[src/byos/authClient.ts](../../../../src/byos/authClient.ts)）**
  - リフレッシュ実行前に `localStorage`（`fragmenta_byos_oauth_token_v1`）から最新トークンを再読込し、別リクエストや別タブで既に更新済みの有効なトークンがあれば `POST /oauth/token` を再送信せずそれを利用する。
- **セッション破棄条件の限定（[src/byos/authClient.ts](../../../../src/byos/authClient.ts)）**
  - `resolveValidToken` で `refreshAccessToken` が失敗した際、無条件で `clearAuthToken()` を呼ばないようにする。
  - 明確な認可失効（`400` / `401` 等）かつ `localStorage` 上のトークンが未更新の場合のみセッションを破棄し、通信エラー等の一時的な失敗ではトークンを保持する。
- **単体テストの整備**
  - 同時リフレッシュ要求の集約、再マウントを跨ぐ進行中リフレッシュの維持、別タブ更新済みトークンの再利用、一時的通信エラー時のセッション保持、認可失効時のセッション破棄を検証する単体テストを追加する。

## 完了条件

- `<StrictMode>` 下の再マウントや複数リクエスト競合時でもリフレッシュトークンが二重送信されず、セッションが維持されること。
- ネットワークエラー等の一時的な失敗で強制ログアウトされないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
