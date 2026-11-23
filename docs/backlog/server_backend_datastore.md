# サーバーバックエンド型データストア

## 概要
現在の BYOS（GitLab + IndexedDB）方式とは別に、自前 API + RDB バックエンド構成を採用する場合の検討案。データ量が数千〜数万件を超える場合や、複数人・高頻度の同時編集が必要になった場合の移行先として想定する。

## 技術スタック案
- **バックエンド API / ホスティング**: Cloudflare Workers（Static Assets 統合によりフロントエンド配信と API を単一構成で提供）。API は Hono 等の Web 標準ベースで構築し、DB アクセスをアダプタ層（`worker/db/`）に隔離して将来的な Node.js + SQLite / PostgreSQL（Supabase 等）への移植性を保つ。
- **データベース**: Cloudflare D1（SQLite ベース）。UUID や日時はアプリケーション側で生成し ISO 8601 文字列として扱う。
- **フロントエンド連携**: `src/repositories/` に `ApiNoteRepository` を追加して差し替え可能にする。
- **認証・認可**: Nostr 互換の秘密鍵・公開鍵によるチャレンジ＆レスポンス署名認証（NIP-07 ブラウザ拡張等に対応し、メール・パスワードは保持しない）。

## データベーススキーマ案（D1 / SQLite ベース）
- **`notes`**: `id` (PK), `user_id`, `content`, `color`, `is_pinned`, `created_at`, `updated_at`
- **`note_links`**: `from_note_id` (PK, FK), `to_note_id` (PK, FK), `position`
- **`tags`**: `id` (PK), `user_id`, `name` (`(user_id, name)` で複合 UNIQUE)
- **`note_tags`**: `note_id` (PK, FK), `tag_id` (PK, FK)
- **`auth_challenges`**: `nonce` (PK), `expires_at`

## セキュリティ・認可要件案
- 読み取り（`GET`）は未認証の公開閲覧を許可し、書き込み系（`POST` / `PATCH` / `PUT` / `DELETE`）はサーバー側で認証セッション（HttpOnly Cookie の署名済み JWT 等）を検証する。
- バックエンドの環境変数等に「編集を許可する公開鍵リスト」を保持し、サーバー発行 `nonce` への署名検証＋許可リスト照合に成功した場合のみ編集セッションを発行する。
