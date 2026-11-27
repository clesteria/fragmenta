# BYOS 認証情報の `localStorage` 暗号化保存

## 概要

`src/byos/config.ts` にて `localStorage`（`fragmenta_byos_config_v1`）へ平文保存されている S3 アクセスキー／シークレットキー、および WebDAV パスワード／Bearer トークンについて、暗号化保存やセッション限定保持の導入を検討する。

> [!NOTE]
> OAuth トークンの HttpOnly Cookie 化については [oauth_httponly_cookie.md](../pending/oauth_httponly_cookie.md) に切り出されている。

## 棄却理由（実装しない背景）

- 本アプリは完全静的 SPA（サーバーレス・個人用 BYOS）であり、ブラウザ外に秘密鍵を保管する場所がない。
- Web Crypto API 等で暗号化しても、復号鍵をコードや `localStorage` に置けば同一オリジン上の XSS に対する防御にならず、ユーザーに毎回パスフレーズや認証情報の再入力を強いる場合は個人利用ツールとしての UX を大きく損なう。
- 現状は Markdown サニタイズ（生 HTML 無効化・URL スキーム検証）、SVG 添付禁止＋Canvas 再エンコード、本番 CSP により XSS リスクを低く抑えているため、UX を犠牲にしてまで実装する妥当性が低いと判断し `rejected` とする。
