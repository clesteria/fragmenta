# Task 09: サンプルデータの日英両対応・構成整理・言語別シード

## 目的

サンプルワークスペースの構成を整理したうえで日英両バージョンのサンプルデータを整備し、初回起動時の言語解決結果（`resolveInitialLocale()`）に応じて適切な言語セットを投入できるようにする。

## 要件・仕様

- **サンプルワークスペースの構成整理**
  - `ws-dev`（「開発ナレッジ（サンプル）」）を廃止する。
  - `ws-log`（「日常ログ（マイクロブログ例）」）はワークスペース固有設定（日時表示・公開閲覧時ソート順）の動作例として維持し、`ws-guide` から `ws-log` の存在と用途へ誘導するカードを配置する。
- **日英両バージョンの整備と内容更新**
  - [sampleData.ts](../../../src/repositories/sampleData.ts) および [sampleWorkspaces.ts](../../../src/repositories/sampleWorkspaces.ts) に、日本語版・英語版それぞれのワークスペース定義とカード群を用意する（英語ワークスペース名は `Getting Started` / `Settings & Sync` / `Daily Log (Microblog)` 等）。
  - 現在の英語 UI 表記（`Card`, `Workspace`, `Deck`, `Chain`, `Focus`, `Storage`, `Save` 等）に合わせて操作案内を更新する。
  - GitLab / S3 連結手順について、英語 UI の入力項目名ごとに外部サービス側で何を取得・設定するかを `Chain`（必要に応じた分岐を含む）で 1 手ずつ説明する構成にする（コピペ用の長文設定スニペットは追加しない）。
- **初回シード時の言語別投入**
  - 初回起動時のデータ投入処理で、既存の `resolveInitialLocale()` の結果（`en` / `ja`）に応じたサンプルワークスペース・サンプルカードセットを投入する（既存データがある場合は変更しない）。
  - 単体テスト・E2E テスト（`gotoApp` 等）が英語デフォルト・言語別シードと整合するよう更新・追加する。

## 完了条件

- `ws-dev` が削除され、`ws-guide` / `ws-settings` / `ws-log` の日英両セットが整備されていること。
- 初回シード時に `resolveInitialLocale()` に応じて `en` または `ja` のどちらか 1 セットだけが投入されること。
- `npm test`、E2E テスト、および `npm run build` がパスすること。
