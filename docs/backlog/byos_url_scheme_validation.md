# BYOS 接続先 URL のスキーム検証（HTTPS 強制 / Open Redirect 対策）

## 概要
BYOS 設定（GitLab / S3 互換 / WebDAV）で入力・保存される接続先 URL に対してスキーム検証を導入し、平文通信（`http://`）や不正な URI スキームによる Open Redirect・意図しない遷移を防止する。

## 現状と課題
- `src/byos/config.ts` の `saveByosConfig` や各ストレージプロバイダ（`s3Storage.ts`, `webdavStorage.ts`）、`src/byos/oauthPkce.ts` の `startPkceLogin` で `gitlabUrl`, `s3Endpoint`, `s3PublicUrl`, `webdavUrl` のスキームが検証されていない。
- `startPkceLogin` は `${config.gitlabUrl}/oauth/authorize?...` を直接 `window.location.assign()` へ渡しているため、`http://` 設定時の認可コード・トークン平文送信や、`localStorage` 改ざんによる不正スキーム遷移の余地がある。
- 本番ビルドの CSP（`connect-src 'self' https:`）は `fetch` を制限できるが、ナビゲーションや開発環境では防げない。

## 対応方針
- `saveByosConfig` および各プロバイダ／OAuth 開始処理で `new URL()` によるパースとスキーム検証を実施し、原則 `https:` のみ許可する。
- セルフホストやローカル検証用の例外が必要な場合は、`http://localhost` / `http://127.0.0.1` 等に限定するか、明示的な警告表示の上で許可する仕様を検討する。
