# Task 02: WebDAV プロバイダ対応

## 目的

セルフホスト・自宅サーバ（Nextcloud / ownCloud / NAS / Apache・Nginx WebDAV 等）を用いて、自分のデータを完全に手元の管理下に置きたいユーザー向けの外部ストレージ（BYOS）プロバイダとして WebDAV を追加する。

## 要件・仕様

- **プロバイダ抽象化と設定拡張**
  - `RemoteProviderType` に `'webdav'` を追加し、`createRemoteStorageProvider` から `WebDavStorageProvider` を生成できるようにする。
  - `ByosConfig` および `SettingsModal` の「保存先・外部連携」タブを拡張し、WebDAV ベース URL・格納ルートパス・認証方式（Basic 認証のユーザー名／アプリパスワード、または Bearer トークン）を設定できるようにする。
- **ディレクトリ自動作成とファイル操作**
  - `data/<id>.json` や `images/<ws_id>/<image_id>.webp` を `PUT` する前に、不足している親ディレクトリを `MKCOL` で順次作成する（既存ディレクトリへの `405` 等は正常扱いでスキップ）。
  - `GET` / `PUT` / `DELETE` でテキスト JSON と WebP バイナリを扱う。
- **排他制御と非原子同期の安全順序**
  - `ETag` および `If-Match`（新規作成時は `If-None-Match: *`）による楽観的ロックを実装する。
  - 複数ファイルの原子的トランザクションがないため、同期処理は「①ディレクトリ確保（`MKCOL`）＋画像 `PUT` → ②JSON `PUT`（競合チェック付き）→ ③不要画像 `DELETE`」の順序で実行する。

## エッジケース・制約

- セルフホスト環境側で適切な CORS 設定（`GET / PUT / DELETE / MKCOL / HEAD`、`Authorization / If-Match / If-None-Match`、`Expose-Headers: ETag`）が必要である点を設定 UI・マニュアルへ明記すること。
- クレデンシャルをブラウザ側で保持するため、アプリ専用パスワードの発行・利用を推奨すること。
- サーバー実装によって `MKCOL` や `If-Match` のレスポンスコードに差異がある場合も安全にハンドリングすること。

## 完了条件

- WebDAV プロバイダでのディレクトリ作成・pull / push / 画像同期・競合検知が動作し、モック通信を用いた単体テストがすべてパスすること。
