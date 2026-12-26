# Task 01: 初期データとデモ用サンプルデータの分離・整理

## 目的

通常ビルドの初回起動時に投入するデータを最小限の「初期データ」（1 Workspace・連結なしの 3 Card）へ縮小し、現在の 3 Workspace（`wsguide` / `wssettings` / `wslog`）からなる「サンプルデータ」全体をデモビルド（`VITE_IS_DEMO === 'true'`）専用へ分離する。あわせて README スクリーンショット撮影および単体・E2E テストを新しい構成へ追従させる。

## 要件・仕様

- **呼称とデータ分離**
  - 通常ビルドの初回投入物を「初期データ」（`initialData.ts`）、デモビルド専用の 3 Workspace 構成を「デモ用データ」（`demoData.ts` / `demoWorkspaces.ts`、従来の `sampleData.ts` / `sampleWorkspaces.ts` から改名）としてモジュール・関数名・ドキュメントの呼称を整理する。
  - `VITE_IS_DEMO` の判定は [headMeta.ts](../../../src/domain/headMeta.ts) 既存の `isDemoBuildFlag`（`vite.config.ts` 用）と重複・齟齬がないよう整理しつつ、フロントエンド側で非デモビルドの `demoData.ts` 除外（Rollup の DCE）を確実に効かせるため、関数呼び出し経由ではなく `import.meta.env.VITE_IS_DEMO === 'true'` の直接評価（定数化または静的ガード）を維持する。
  - `VITE_IS_DEMO === 'true'` 時のみ既存の `wsguide` / `wssettings` / `wslog` を投入する（[workspacesStore.ts](../../../src/stores/workspacesStore.ts)・[localNoteRepository.ts](../../../src/repositories/localNoteRepository.ts)・[demoWorkspaces.ts](../../../src/repositories/demoWorkspaces.ts)）。非デモビルドでは `demoData.ts` がバンドルへ残らない静的ガード構造を維持し、ビルド成果物（`dist/assets/`）でデモ用フルデータが含まれていないことを確認する。
  - [localNoteRepository.ts](../../../src/repositories/localNoteRepository.ts) の不要なデフォルト引数 `workspaceId = 'wsguide'` を削除し、必須引数とする（既存呼び出し元 8 箇所はすべて `workspaceId` を明示済み）。
- **通常ビルドの初期データ構成**
  - 初期 Workspace は ID を `'deleteme'`、表示名を `'Tutorial'`（日英共通）とする。アイコンは既存アイコンから任意に選択する。
  - Card は連結（`next_note_ids`）を使わず、一覧で見渡せるフラットな 3 枚構成（日英対応）とする。`color`・`is_pinned`・`tags`・表示順は現行の該当 3 枚を踏襲し、デモ環境へのリンクは含めない。
    - `fragmenta` の基本概念（現行 `guide-welcome` 相当）
    - 使い始め方（現行 `guide-start-workspace` の 1 枚目相当。見出しの太字部分は JA `Workspace の追加と整理` / EN `Adding & Managing Workspaces` とし、本文中の「3 つの Workspace」等の記述は 1 Workspace 前提へ調整、`guide-workspace` への連結は持たせない）
    - スキーマ変更とバックアップ（現行 `guide-schema-backup-notice` 相当。本文中の「デモ環境」言及は削り、日英ともに更新前のバックアップ案内へ整える）
- **README スクリーンショット撮影（`npm run screenshot:readme`）への対応**
  - [captureReadmeScreenshots.ts](../../../scripts/captureReadmeScreenshots.ts) はデモビルドを撮影対象とする（初期データの 3 Card ではなくフル構成で撮影するため）。
  - 通常ビルドの `dist/` を上書きしないよう、[playwright.config.ts](../../../playwright.config.ts) の既存流儀（`dist-share/`・`dist-public-single/`）に合わせてデモビルドは別 `outDir`（`dist-demo/`）へ出力し、`.gitignore` にも追加する。あわせて [package.json](../../../package.json) の `screenshot:readme` スクリプトをデモビルド（`VITE_IS_DEMO=true`・`dist-demo/`）の生成・配信向けに更新する（[captureReadmeScreenshots.ts](../../../scripts/captureReadmeScreenshots.ts) 側も `--outDir dist-demo` で配信する）。
  - アプリ本体に手を加えない方針を維持しつつ、撮影スクリプト側で以下のデモビルド専用 UI をスクリーンショットに反映させない処理を行う。
    - トップバーの `DEMO` バッジ（`DemoBadge`）
    - 起動直後に一覧上部へ一時表示されるデモ環境の注意通知トースト（`buildDemoNoticeNotification()` による `alsoToast: true` 通知）
    - アクションメニューボタン（`Display and actions menu`）に表示される通知件数バッジ、および `hasActionableNotification()` による枠線・背景・アイコン色の警告強調スタイル
- **テスト・Playwright 構成の更新**
  - [playwright.config.ts](../../../playwright.config.ts) の既存通常ビルド（ポート `4173`）向け E2E を初期データ（`Tutorial` 1 Workspace・3 Card）前提に更新する。
    - `wsguide` を直接参照している [byos-mock.spec.ts](../../../e2e/byos-mock.spec.ts)・[modals-and-shortcuts.spec.ts](../../../e2e/modals-and-shortcuts.spec.ts) を追従する。
    - 初期データの内容・件数・属性（2 つ目の Workspace・`'Chain と Focus'`・`Untagged` や非 `Pinned` の有無）を暗黙前提としている [bulk-and-workspaces.spec.ts](../../../e2e/bulk-and-workspaces.spec.ts)・[mobile-viewport.spec.ts](../../../e2e/mobile-viewport.spec.ts)・[filters-and-decks.spec.ts](../../../e2e/filters-and-decks.spec.ts)・[import-export.spec.ts](../../../e2e/import-export.spec.ts) について、テスト内で前提データを作成または対象 Card を差し替える形へ更新する。
  - [playwright.config.ts](../../../playwright.config.ts) にデモビルド（`VITE_IS_DEMO=true`・`dist-demo/`・別ポート・`--bypass-lock` 付き）用の `webServer` を追加し、3 Workspace とサンプル Card の投入を検証する軽量 spec を追加する。
  - 単体テスト（[localNoteRepository.test.ts](../../../src/repositories/localNoteRepository.test.ts) 等）を更新し、通常ビルド（初期データ）とデモビルド（サンプルデータ）の両方をそれぞれ検証する。

## 完了条件

- 通常ビルド初回起動時に `deleteme`（表示名 `Tutorial`）1 Workspace・連結なし 3 Card のみが投入され、非デモビルドの成果物にフルサンプルデータが含まれないこと。
- `VITE_IS_DEMO=true` ビルド初回起動時に現行の 3 Workspace（`wsguide` / `wssettings` / `wslog`）とフルサンプルデータが投入されること。
- `LocalNoteRepository` コンストラクタのデフォルト引数 `workspaceId = 'wsguide'` が削除されていること。
- `npm run screenshot:readme` で生成される画像に、上記 3 点のデモビルド専用 UI が写り込まないこと。
- `npm test` および `npm run build` がパスすること。
- 通常ビルド・デモビルドを含む対象範囲の `npx playwright test --project=blink` がパスすること。
