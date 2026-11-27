# GitLab OAuth スコープ（`api`）の最小権限化

## 概要
`src/byos/oauthPkce.ts` の `startPkceLogin` で要求している GitLab OAuth スコープ（`scope: 'api'`）をより狭い権限へ縮小できるか検討する。

## 保留理由（対応の妥当度が低い背景）
- Fragmenta は GitLab の Repository Files API および Commits API を用いてデータの読み書きを行っており、GitLab OAuth の仕様上、REST API 経由でリポジトリファイルへコミットするには `api` スコープが必要となる（`read_repository` / `write_repository` は Git over HTTP/SSH 用であり REST API には使用できない）。
- そのためアプリ側の変更のみでスコープを縮小することは不可能であり、対応の妥当度が低い（運用上の注意喚起や専用アカウント利用の推奨で対処する領域）と判断し `pending` とする。
