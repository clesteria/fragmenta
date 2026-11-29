# Supabase 外部データストア対応（複数人非同期編集・公開閲覧）

## 概要

完全静的 SPA のアーキテクチャを維持したまま、`NoteRepository` の新しい実装（`SupabaseNoteRepository`）として Supabase（PostgreSQL + Auth + Storage）を追加する。これにより、公開閲覧（未認証）とクローズドな複数人による非同期共同編集（認証・許可制）を、自前 API サーバーの構築・運用なしに実現する。

> [!NOTE]
> 本項目は、旧保留案の「単一 JSON 全量読み書きからの段階的脱却（ファイル分割）」「サーバーバックエンド型データストア（自前 Workers + D1）」および「認証プロキシ経由の OAuth トークン HttpOnly Cookie 化」を統合・置き換えたものである。
> 既存の BYOS（Local / GitLab / S3 / WebDAV）は完全静的 SPA の利便性を優先し、認証プロキシを伴う HttpOnly Cookie 化は行わない方針とする。

## 基本方針と運用モデル

- **完全静的 SPA の維持**: フロントエンドは `@supabase/supabase-js` を動的インポートして直接 Supabase へ接続し、静的ホスティング（GitLab Pages / Cloudflare Pages 等）のまま配信する。
- **ビルド時 `.env` による接続先固定**:
  - `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 等をビルド時に埋め込み、公開閲覧者がアクセスした時点で即座にデータを読み込めるようにする。
  - Supabase 固定ビルド時は、設定画面（`SettingsModal`）のデータストア切り替え UI（`Local` / `GitLab` / `S3` / `WebDAV`）を非表示にし、「編集者ログイン／ログアウト」およびエクスポート機能のみを提供する（インポートは権限に応じて制限）。
- **クライアントメモリキャッシュの維持**: 数百〜数千件規模を前提に、初回ロード時にアクティブワークスペースの付箋・タグ・Deck をメモリへ保持し、ファセット検索・DAG 展開・関連抽出は現行通り `src/domain/` の純粋関数で高速に処理する。

## 認証・認可（3 段階制御）

- **認証手段**: Supabase Auth（Discord OAuth 等）を利用し、トークン管理・リフレッシュはクライアント SDK に委ねる（XSS 対策としての HttpOnly Cookie 隔離が必要になる場合は、Auth 構成やプロキシ導入有無と合わせて本項目のスコープ内で検討する）。
- **アクセス制御（PostgreSQL RLS で強制）**:
  1. **未認証（公開閲覧）**: `anon key` による `SELECT` のみ許可。UI は既存の閲覧専用モードを適用する。
  2. **ログイン済み・未許可**: 第三者が OAuth ログインしても編集させないため、`allowed_editors` テーブル等で許可リストを管理し、未登録ユーザーは閲覧専用のまま扱う。
  3. **ログイン済み・許可済み（編集者）**: RLS ポリシーおよび編集 UI を有効化する。

## データモデル・同期仕様

- **テーブル構成案**:
  - `workspaces`（`id`, `name`, `icon`, `updated_at`）
  - `notes`（`id`, `workspace_id`, `created_by`, `updated_by`, `content`, `color`, `is_pinned`, `sort_order`, `pinned_sort_order`, `image_id`, `version`, `created_at`, `updated_at`）
  - `note_links`（`workspace_id`, `from_note_id`, `to_note_id`, `position`）
  - `tags`（`id`, `workspace_id`, `name`, `is_pinned`, `pinned_sort_order`）
  - `note_tags`（`note_id`, `tag_id`）
  - `decks`（`id`, `workspace_id`, `name`, `sort_order`, `conditions` (`jsonb`)）
  - `allowed_editors`（`user_id`, `role`, `created_at`）
- **画像ストレージ**: Supabase Storage の Public バケット（`images/<ws_id>/<image_id>.webp`）を使用し、閲覧時は公開 URL から直接取得、書き込み・削除は許可済み編集者のみに制限する。
- **原子性と競合制御**:
  - 削除時の `next_note_ids` 繋ぎ直し（`relinkNotesOnDelete`）、タグ付け替え、並び順一括更新（`updateNoteOrders`）などは PostgreSQL の RPC（SQL 関数）として 1 トランザクションで実行する。
  - `notes.version` を用いた楽観的ロックにより、同時編集による無自覚な上書きを検知・防止する。
  - 書き込み UI は楽観的更新で体感速度を維持し、エラー時のみロールバックする。

## 検討・留意事項

- リポジトリ内で PostgreSQL スキーマ（テーブル・RLS・RPC）の SQL 定義およびマイグレーション手順を管理する必要がある。
- Supabase Cloud の無料プランは 7 日間非アクティブで自動休止（Pause）するため、常時公開用途での運用方針（有料プラン利用や休止許容など）を事前に決める必要がある。
- `useNotes.ts` において「手動同期バッチ型（BYOS）」と「即時 API 反映型（Local / Supabase）」の同期戦略を整理して肥大化を防ぐ。
