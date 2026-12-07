# Task 07: OAuth トークン保管の安全性向上（CSP 厳格化・依存監査）

## 目的

ブラウザの `localStorage` に OAuth アクセストークン・リフレッシュトークンを保存する SPA 構成において、XSS によるトークン漏洩リスクを低減するため、クライアント側で完結できる防御策（サニタイズ監査・CSP 強化）を実施する。

## 要件・仕様

- **依存ライブラリのサニタイズ・XSS 監査**
  - `react-markdown` / `remark-gfm` のリンク・HTML 描画における XSS 耐性（`javascript:` URL 等の扱い、生 HTML 無効化）を確認し、必要に応じて明示的な制限を追加する。
  - `npm audit` による依存パッケージの脆弱性チェックを実施する。
- **Content Security Policy（CSP）の整備**
  - `index.html` またはホスティング想定設定向けに、`script-src`・`object-src`・`connect-src`（GitLab API / OAuth 先許可）等を整理した CSP 方針を策定・適用する。

## エッジケース・制約

- サーバーレス静的ホスティング（GitLab Pages / Cloudflare Pages 等）でインラインスクリプト（テーマ初期適用）や Vite ビルド成果物が正常動作すること。
- 認証プロキシ経由の HttpOnly Cookie 化は本タスク対象外（バックログ管理）。

## 完了条件

- Markdown 描画の安全性確認・脆弱性点検が完了し、CSP 適用状態でも通常利用および OAuth 認証が正常動作すること。
