# Task 09: サンプルデータの日英両対応・構成整理・言語別シード

## 目的

サンプルワークスペースの構成を整理したうえで日英両バージョンのサンプルデータを整備し、初回起動時の言語解決結果（`resolveInitialLocale()`）に応じて適切な言語セットを投入できるようにする。

## 要件・仕様

- **サンプルワークスペースの構成整理**
  - `ws-dev`（「開発ナレッジ（サンプル）」）を廃止する。
  - `ws-log`（「日常ログ（マイクロブログ例）」）はワークスペース固有設定（日時表示・公開閲覧時ソート順）の動作例として維持し、`ws-guide` から `ws-log` の存在と用途へ誘導するカードを配置する。
- **日英両バージョンの整備と内容更新**
  - [sampleData.ts](../../../src/repositories/sampleData.ts) および [sampleWorkspaces.ts](../../../src/repositories/sampleWorkspaces.ts) に、`ws-guide` / `ws-settings` / `ws-log` それぞれの日本語版・英語版ワークスペース定義とカード群を用意する（英語ワークスペース名は `Getting Started` / `Settings & Sync` / `Daily Log (Microblog)` 等、英語版 `ws-log` の `noteDateFormat` は `'%Y-%m-%d (%a) %H:%M'` を用いる）。
  - 日本語版マニュアル内の UI 項目・概念名を含め、操作案内はすべて現在の英語 UI 表記（`Card`, `Workspace`, `Deck`, `Chain`, `Focus`, `Storage`, `Save` 等）に合わせて更新する。
  - GitLab / S3 連結手順について、英語 UI の入力項目名ごとに外部サービス側で何を取得・設定するかを `Chain`（必要に応じた分岐を含む）で 1 手ずつ説明する構成にする（コピペ用の長文設定スニペットは追加しない）。
- **初回シード時の言語別投入**
  - [localNoteRepository.ts](../../../src/repositories/localNoteRepository.ts)・[workspacesStore.ts](../../../src/stores/workspacesStore.ts)・[remoteMigration.ts](../../../src/byos/remoteMigration.ts) が同一の `resolveInitialLocale()` 結果（`en` / `ja`）に基づく取得関数を参照し、ワークスペース一覧と初期投入カードの言語が常に一致するようにする（既存データがある場合は変更しない）。
  - 単体テスト・E2E テスト（[playwright.config.ts](../../../playwright.config.ts) の `locale: 'ja-JP'` 前提、`ws-dev` 廃止や見出し変更に伴う [bulk-and-workspaces.spec.ts](../../../e2e/bulk-and-workspaces.spec.ts)・[mobile-viewport.spec.ts](../../../e2e/mobile-viewport.spec.ts) 等の追従、および英語・日本語シードの検証）を更新・追加する。

## 完了条件

- `ws-dev` が削除され、`ws-guide` / `ws-settings` / `ws-log` の日英両セットが整備されていること。
- 初回シード時に `resolveInitialLocale()` に応じて `en` または `ja` のどちらか 1 セットだけが投入されること。
- `npm test`、E2E テスト、および `npm run build` がパスすること。
