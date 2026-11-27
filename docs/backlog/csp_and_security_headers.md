# CSP 見直しとセキュリティレスポンスヘッダ（クリックジャッキング対策）の整備

## 概要
ビルド時の `<meta>` タグ CSP だけではカバーできないクリックジャッキング対策（`frame-ancestors`）や、ホスティング環境側で付与すべき HTTP セキュリティヘッダの標準設定を整備する。

## 現状と課題
- `vite.config.ts` の `PRODUCTION_CSP` は `<meta http-equiv="Content-Security-Policy">` として出力されているが、仕様上 `<meta>` タグ内では `frame-ancestors` ディレクティブが無視されるため、クリックジャッキング対策がコード側で担保されていない。
- 開発サーバ（`vite dev`）には CSP が適用されない（`apply: 'build'`）。
- BYOS 対応のため `img-src 'self' blob: data: https:` や `connect-src 'self' https:` が広く設定されている。

## 対応方針
- 静的ホスティング先（Cloudflare Pages の `_headers` や Nginx / GitLab Pages 向け設定例）に `Content-Security-Policy`（`frame-ancestors 'none'` 含む）、`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer` 等を付与する構成テンプレートおよびドキュメントを整備する。
