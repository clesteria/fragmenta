# Task 05: CSP 見直しとセキュリティレスポンスヘッダ（クリックジャッキング対策）の整備

## 目的

ビルド時の `<meta>` タグ CSP だけではカバーできないクリックジャッキング対策（`frame-ancestors`）や、ホスティング環境側で付与すべき HTTP セキュリティヘッダの標準設定を整備し、静的 SPA 配信時の防御力を高める。

## 要件・仕様

- **HTTP セキュリティヘッダ設定例の整備（ビルド成果物には非同梱）**
  - 特定ホスティング固有の `public/_headers` 等はビルド成果物へ含めず、ドキュメント上で設定例として提供する。
  - `Content-Security-Policy`（`frame-ancestors 'none'` を含む）、`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer` 等を付与する各種ホスティング向け設定例（Nginx / Cloudflare Workers・Pages / GitLab Pages 等）を整備する。
- **`vite.config.ts` の CSP 見直しと `style-src 'unsafe-inline'` 脱却の検証**
  - 現行 `PRODUCTION_CSP` の各ディレクティブ（`img-src`, `connect-src` 等）に不要な緩和や整合性の問題がないか点検する。
  - `style-src 'unsafe-inline'` を外して `style-src 'self'` へ引き締められるか、インライン `style={{ ... }}` の CSS クラス／CSSOM 化と本番ビルドでの実機検証を行い、無理なく対応可能であれば `'unsafe-inline'` を廃止する（不可の場合のみ維持し、理由を記録する）。
- **ドキュメント更新**
  - `docs/design_spec.md`（および必要に応じ `README.adoc`）のセキュリティ・デプロイ節へ、推奨セキュリティヘッダと `<meta>` CSP の制約事項を追記する。

## 完了条件

- ホスティング環境向けのセキュリティレスポンスヘッダ設定および関連ドキュメントが整備されていること。
- `npm test` および `npm run build` がパスすること。
