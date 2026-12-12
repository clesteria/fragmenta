# Task 04: レイアウト・グリッド UI の英語化

## 目的

モーダルを除くメイン画面全体（トップバー、サイドバー、一括操作バー、フィルタバー、トースト、グリッド、カード一覧）の英語固定 UI 文言を英語化し、対応する E2E テストを追従させる。

## 要件・仕様

- **表記・用語統一ルール**
  - 英字ケーシングは **Sentence case** に統一する。
  - 主要用語は `Card`（主操作の視覚ラベルは `New` / `Edit`）、`Chain`、`Focus`、`Storage`、`Untagged`、`All`、`Tag`、`Workspace`、`Deck`、`Pinned` で統一する。
- **対象ファイルの英語化**
  - [App.tsx](../../../src/App.tsx) および `src/components/layout/`、`src/components/masonry/`、`src/components/ui/`、[ErrorBoundary.tsx](../../../src/components/ErrorBoundary.tsx) のボタン・ラベル・メニュー項目・ツールチップ（`title`）・入力プレースホルダ・空状態メッセージを英語化する。
  - `src/components/cardColors.ts`（Task 01 でリネーム）および [workspaceIconOptions.ts](../../../src/components/workspaceIconOptions.ts) の表示ラベルを英語化する。
- **単体・E2E テストの追従**
  - `src/components/layout/*.test.ts` および `e2e/` 配下のうち、メイン画面・サイドバー・一括操作・フィルタ・ソート・パーマリンク等のロケータを新しい英語 UI 文言へ更新する。

## 完了条件

- モーダル以外の UI コンポーネントに英語固定対象の日本語文言が残っていないこと。
- `npm test`、E2E テスト、および `npm run build` がパスすること。
