# Task 03: エラーメッセージ日英対応基盤の整備と純粋 TS 層の翻訳対応

## 目的

過去の英語統一リファクタリング（`2f2f3c8`）によって英語のみになっていたエラーメッセージを、本来の設計意図通り「文に属するものは日英（JA/EN）切り替え対象」へ是正する。まず本タスクでは、`AGENTS.md` の規約記述を是正したうえで、SolidJS に依存しない純粋な TypeScript 層（`domain` / `byos` / `repositories` / `storage`）で日英両方のエラー文言を保持・解決できる基盤と対象箇所の翻訳を整備する。

## 要件・仕様

- **規約ドキュメントの是正（`AGENTS.md`）**
  - 「言語・ドキュメント」節を修正し、エラーメッセージなど文章に属するものは日英切り替え対象とする旨を明記する（UI 概念名 `Card`, `Workspace`, `Tag`, `Deck`, `Chain`, `BYOS` 等の英語表記統一ルールは維持する）。

- **純粋 TS 層のエラー日英対応基盤（`src/domain/`）**
  - `src/domain/` に SolidJS に依存しないエラー文言保持・解決ヘルパー（例：`LocalizedError` クラス、または `LocalizedText` を保持・解決する `resolveLocalizedErrorMessage(error, locale)` 等）を新設する。
  - 既存の `Error.message`（英語）は後方互換・デバッグ・既存 `toThrow` テストやログ参照用として維持しつつ、日本語文言（`ja`）を合わせて参照・解決できる構造にする。
  - `RemoteAuthError` / `RemoteConflictError` / `RemotePartialSyncError` 等の専用エラークラスも日英解決に対応する。

- **純粋 TS 層エラーメッセージの日英化（`src/domain/`, `src/byos/`, `src/repositories/`, `src/storage/`）**
  - `2f2f3c8` で英語化されたエラーメッセージ（`src/domain/`, `src/byos/`, `src/repositories/`, `src/storage/`）を洗い出し、当時の日本語メッセージを基本として日英両方の文言を持たせる（`2f2f3c8` 以降に追加された英語のみのエラー文言については、文体・用語基準に合わせて日本語文言を作成する）。
  - 単体テスト（`src/**/*.test.ts`）を追加・更新し、`en` / `ja` それぞれのロケールで期待通りのエラー文言が解決されることを検証する。

## 完了条件

- `AGENTS.md` の言語規約が是正されていること。
- `src/domain/`, `src/byos/`, `src/repositories/`, `src/storage/` が SolidJS に依存しない純粋 TS 層のまま、各エラー文言が `en` / `ja` の両方で解決できること。
- 新規ヘルパーおよび対象モジュールの単体テストが整備され、`npm test`、`npm run build`、`npm run lint` がパスすること。
