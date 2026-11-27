# Task 01: BYOS 接続先 URL のスキーム検証（HTTPS 強制 / Open Redirect 対策）

## 目的

BYOS 設定（GitLab / S3 互換 / WebDAV）で入力・保存・利用される接続先 URL に対してスキーム検証を導入し、平文通信（`http://`）によるトークン露出や不正な URI スキームによる Open Redirect・意図しない遷移を防止する。

## 要件・仕様

- **URL バリデーション関数の整備（`src/byos/config.ts`）**
  - `gitlabUrl`, `s3Endpoint`, `s3PublicUrl`, `webdavUrl` に対して `new URL()` によるパースとスキーム検証を行う。
  - 原則として `https:` のみ許可し、`javascript:` / `data:` / `file:` 等および平文の `http:` を拒否する。
  - ローカル開発・検証用途の例外として、ホスト名が `localhost` / `127.0.0.1` / `[::1]` の場合のみ `http:` を許可する（`192.168.*.*` 等の LAN 内 IP は盗聴リスクおよび本番 CSP の `connect-src 'self' https:` との不整合から許可しない）。
- **保存時・読込時・利用時の多層防御**
  - `saveByosConfig` での設定保存時、および `loadByosConfig` での設定復元時（`localStorage` 改ざん対策）に検証を適用する。
  - `src/byos/oauthPkce.ts` の `startPkceLogin` で `window.location.assign()` を呼ぶ直前、および `s3Storage.ts` / `webdavStorage.ts` / `remoteStorage.ts` のリクエスト発行前にも URL スキームを検証する。
- **単体テストの追加**
  - `https:` の許可、`http:`・`javascript:`・不正 URL 文字列の拒否を検証する単体テストを追加する。

## 完了条件

- BYOS の各接続先 URL に対して不正スキームおよび原則 `http:` が保存・実行時に拒否されること。
- `npm test` および `npm run build` がパスすること。
