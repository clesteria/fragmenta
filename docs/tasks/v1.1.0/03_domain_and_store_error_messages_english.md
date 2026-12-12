# Task 03: ドメイン・ストア層のエラーメッセージ英語化と規約更新

## 目的

UI コンポーネントに依存しない純粋 TypeScript 層（`domain` / `repositories` / `byos` / `storage`）および `stores` / `hooks` 層のシステムエラー・通知文言を英語化し、あわせて [AGENTS.md](../../../AGENTS.md) の UI 文言ルールをハイブリッド方針へ整合させる。

## 要件・仕様

- **システムエラー・検証メッセージの英語化**
  - `src/domain/`（[disclaimer.ts](../../../src/domain/disclaimer.ts) を除く）、`src/byos/`、`src/repositories/`（[sampleData.ts](../../../src/repositories/sampleData.ts)・[sampleWorkspaces.ts](../../../src/repositories/sampleWorkspaces.ts) を除く）、`src/storage/` にあるエラーメッセージ・バリデーション文言を英語化する（Sentence case、UI 向け表現では `card` を用いる）。
  - `src/stores/` および `src/hooks/` から返却・通知するエラー／ステータス文字列（同期エラー、インポート・エクスポート結果通知、Undo トースト用メッセージ等）を英語化する。
- **単体テストの追従**
  - 文言アサーションを含む既存単体テスト（`src/**/*.test.ts`）を新しい英語メッセージへ更新する。
- **[AGENTS.md](../../../AGENTS.md) の規約更新**
  - 「UI 文言は日本語で統一する」としている記述を、通常 UI・エラー・`aria-label` は英語固定（Sentence case）、重要文章のみ日英切替とするハイブリッド方針へ更新する（コードコメント・JSDoc・`docs/` は引き続き日本語）。

## 完了条件

- `disclaimer.ts` および `sampleData.ts` / `sampleWorkspaces.ts` を除く非 UI 層に日本語のエラー・通知文言が残っていないこと。
- [AGENTS.md](../../../AGENTS.md) がハイブリッド言語方針と矛盾しない記述になっていること。
- `npm test` および `npm run build` がパスすること。
