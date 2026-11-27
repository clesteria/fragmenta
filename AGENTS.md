# Fragmenta Project Rules

## アーキテクチャ・レイヤ分離

- `src/domain/`, `src/repositories/`, `src/byos/`, `src/storage/` は UI ランタイム（React）に依存しない純粋な TypeScript 層として維持する。React コンポーネントや Hooks をこれらのディレクトリから import しない。
- ドメインロジックや外部ストレージ実装を追加・変更した場合は、対応する単体テスト（`src/**/*.test.ts`）を整備する。

## 完全静的 SPA・セキュリティ前提

- 本アプリはバックエンドサーバーを持たない完全静的 SPA（`base: './'`）として動作する前提を崩さない。
- `VITE_*` 環境変数はビルド時にフロントエンドバンドルへ埋め込まれるため、API シークレット・アクセスキー・パスワード等の機密値をデフォルト値や環境変数仕様に含めない。
- Markdown 描画は `MarkdownRenderer.tsx`（生 HTML 無効・URL スキーム制限）を通し、`dangerouslySetInnerHTML` や `eval` を使用しない。

## 言語・ドキュメント

- UI 文言、コード内のコメント・JSDoc、および `docs/` 配下の設計書・タスク・バックログは日本語で統一する。
- コミットメッセージは Conventional Commits 形式の英語で記述する（詳細は `.agents/skills/git-commit/SKILL.md` を参照）。
