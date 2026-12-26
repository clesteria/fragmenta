# `localStorage` / `sessionStorage` アクセスの例外ハンドリング統一

- **想定区分（目安）**: PATCH

## 概要

[oauthPkce.ts](../../src/byos/oauthPkce.ts) および [remoteConnect.ts](../../src/byos/remoteConnect.ts) で不揃いになっている `localStorage` / `sessionStorage` アクセス時の `try/catch` ガードを統一し、ストレージ制限環境や容量超過時の未処理例外を防ぐ。

## 現状と課題

- [oauthPkce.ts](../../src/byos/oauthPkce.ts) では読み取り側（`readTokenMap`, `getStoredAuthToken`）に `try/catch` がある一方、書き込み・削除・PKCE セッション消費（`writeTokenMap`, `saveAuthToken`, `clearAuthToken`, `sessionStorage.setItem` / `getItem` / `removeItem`）が未ガードとなっている。
- [remoteConnect.ts](../../src/byos/remoteConnect.ts) でも `getPendingRemoteConnectDraft` には `try/catch` があるが、`savePendingRemoteConnectDraft` と `clearPendingRemoteConnectDraft` は未ガードとなっている。
- プライベートブラウジング・ストレージ禁止設定・容量超過（`QuotaExceededError`）の環境で、未処理例外が発生し得る。

## 対応方針

- 読み取り・削除系は安全にフォールバック（`null` 返却や no-op）するよう `try/catch` を統一する。
- 書き込み系（`saveAuthToken`, `savePendingRemoteConnectDraft`）は、黙殺してよいか・呼び出し元へローカライズ済みエラーを返すかを整理したうえで実装し、単体テストで例外発生時の挙動を検証する。
