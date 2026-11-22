# バックログ（未整理アイデア・将来検討事項）

実装時期や優先度が未確定のアイデア、および将来的に検討する拡張仕様をここに記録する。
実装に着手する際は `docs/tasks/phaseX/` 配下へタスクとして切り出す。

---

## サーバーバックエンド型データストア

現在の BYOS（GitLab + IndexedDB）方式とは別に、自前 API + RDB バックエンド構成を採用する場合の検討案。
データ量が数千〜数万件を超える場合や、複数人・高頻度の同時編集が必要になった場合の移行先として想定する。

### 技術スタック案
* **バックエンド API / ホスティング**: Cloudflare Workers（Static Assets 統合によりフロントエンド配信と API を単一構成で提供）
  * API は Hono 等の Web 標準（Fetch API / Web Crypto API）ベースのフレームワークで構築し、DB アクセスをアダプタ層（`worker/db/`）に隔離する。これにより将来的に Node.js + SQLite や PostgreSQL（Supabase 等）へ移植・マルチ DB 対応する際のオーバーヘッドを最小限に留める。
* **データベース**: Cloudflare D1（SQLite ベース。将来的な SQLite / PostgreSQL への差し替えを許容）
* **フロントエンド連携**: `src/repositories/` に `ApiNoteRepository` を追加して差し替え可能にする。
* **認証・認可**: Nostr 互換の秘密鍵・公開鍵によるチャレンジ＆レスポンス署名認証（NIP-07 ブラウザ拡張等に対応し、メールアドレス・パスワードは保持しない）。

### データベーススキーマ案（D1 / SQLite ベース）
※汎用 SQLite や PostgreSQL へ移行・対応しやすいよう、UUID や日時はアプリケーション側で生成し ISO 8601 文字列として扱う。

#### `notes`（付箋本体）
| カラム名 | データ型 | 制約・デフォルト | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | `text` | PK | 付箋ID（UUID文字列） |
| `user_id` | `text` | `NOT NULL` | 所有者識別子（公開鍵 `pubkey` 等） |
| `content` | `text` | `NOT NULL`, `default ''` | 本文（Markdown形式・200文字上限） |
| `color` | `text` | `NULL` | カード背景色の識別子（例: `'default'`, `'red'`, `'blue'`） |
| `is_pinned` | `integer` | `NOT NULL`, `default 0` | ピン留め表示フラグ（`0`: false, `1`: true） |
| `created_at` | `text` | `NOT NULL` | 作成日時（ISO 8601 UTC文字列） |
| `updated_at` | `text` | `NOT NULL` | 更新日時（ISO 8601 UTC文字列） |

#### `note_links`（付箋間リンク：分岐連結対応）
| カラム名 | データ型 | 制約・デフォルト | 説明 |
| :--- | :--- | :--- | :--- |
| `from_note_id` | `text` | PK, FK (`notes.id`), `ON DELETE CASCADE` | 接続元付箋ID |
| `to_note_id` | `text` | PK, FK (`notes.id`), `ON DELETE CASCADE` | 接続先付箋ID |
| `position` | `integer` | `NOT NULL`, `default 0` | 並び順 |

#### `tags`（タグマスタ）
| カラム名 | データ型 | 制約・デフォルト | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | `text` | PK | タグID（UUID文字列） |
| `user_id` | `text` | `NOT NULL` | 所有者識別子（公開鍵 `pubkey` 等） |
| `name` | `text` | `NOT NULL` | タグ名（`(user_id, name)` で複合UNIQUE制約） |

#### `note_tags`（付箋・タグ中間テーブル）
| カラム名 | データ型 | 制約・デフォルト | 説明 |
| :--- | :--- | :--- | :--- |
| `note_id` | `text` | PK, FK (`notes.id`), `ON DELETE CASCADE` | 付箋ID |
| `tag_id` | `text` | PK, FK (`tags.id`), `ON DELETE CASCADE` | タグID |

#### `auth_challenges`（署名認証用ワンタイムチャレンジ）
| カラム名 | データ型 | 制約・デフォルト | 説明 |
| :--- | :--- | :--- | :--- |
| `nonce` | `text` | PK | 使い捨てチャレンジ文字列 |
| `expires_at` | `text` | `NOT NULL` | 有効期限（ISO 8601 UTC文字列） |

### セキュリティ・認可要件案
* **公開閲覧・許可ユーザーのみ編集**:
  * 読み取り系エンドポイント（`GET`）は未認証ユーザーからの公開閲覧を許可する。
  * 作成・更新・削除・ピン留め切替などの書き込み系エンドポイント（`POST` / `PATCH` / `PUT` / `DELETE`）は、サーバー（Workers）側で必ず認証セッションを検証し、未認証リクエストは `401 Unauthorized` / `403 Forbidden` で拒否する。
* **公開鍵署名認証（メール不要）**:
  * バックエンドの環境変数等に「編集を許可する公開鍵リスト」を保持する。
  * クライアントはサーバー発行の `nonce` に秘密鍵（NIP-07 拡張機能等）で署名して送信し、サーバーが署名検証と許可リスト照合に成功した場合のみ、HttpOnly Cookie（署名済み JWT 等）による編集セッションを発行する。

---

## BYOS における GitLab 以外の外部データストア対応（特に GitHub）

現在は SPA 完結型の OAuth 2.0 PKCE に対応している GitLab Repository Files API のみを対象としているが、利用者の選択肢を広げるため他の外部ストレージへの対応を検討する。

* **GitHub 対応**:
  * モーダル完結型の同期により API 呼び出し頻度が抑えられるため、REST API のレート制限観点では実用上の問題が生じにくい。
  * ただし GitHub の OAuth トークン交換エンドポイントが CORS 非対応かつ `client_secret` 必須であるため、SPA 完結にする場合は Personal Access Token（PAT）の手動設定方式を採るか、トークン交換のみを仲介する最小限の認証プロキシを組み合わせるかの方針選定が必要になる。
* **その他のクラウドストレージ・ローカルファイル対応**:
  * **クラウドストレージ対応**: `RemoteStorageProvider` インターフェースを活かし、Google Drive、Dropbox、OneDrive、WebDAV、S3 互換ストレージ（Presigned URL / CORS 設定済み環境）等へのアダプタ追加を検討する（各サービスの SPA 完結型 OAuth / PKCE および CORS 対応可否の精査を含む）。
  * **ローカルの File System Access API 対応**: ブラウザの File System Access API を用いて、ローカル PC 上の JSON ファイルへ直接読み書きできる保存先モードを検討する（Chromium 系以外のブラウザやモバイル環境でのフォールバック設計が課題となる）。

---

## フロントエンドバンドルサイズの最適化

現在 `npm run build` 時にチャンクサイズ警告（500 kB 超過、gzip 後 約 182 kB）が出ているが、実利用上の支障はないため緊急の対応は不要。
今後機能追加でサイズが増加した際に最適化を行う場合は、以下の優先度で検討する。

* **`dynamic import()` による遅延読み込み（優先）**:
  * `src/domain/export.ts` 内の `JSZip`（`await import('jszip')`）や、初回表示に不要なモーダル群を動的インポートに切り替え、閲覧のみのユーザーの初回通信量を削減する。
* **`manualChunks` によるベンダー分割（必要に応じて）**:
  * 1 ファイルあたりの上限に収めたい場合や、アプリコード更新時のベンダーライブラリキャッシュ効率を上げたい場合に `vite.config.ts` へ設定する（`chunkSizeWarningLimit` の引き上げのみによる警告抑制は行わない）。
