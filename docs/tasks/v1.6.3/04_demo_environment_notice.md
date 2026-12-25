# Task 04: デモビルド限定のリロードごと注意表示の追加

## 目的

`.env` のデモフラグが有効なビルドに限って、リロードごとに `Demo Environment` の注意を表示できるようにする。非デモ（セルフホスト）ビルドでは対象外の注意文言や専用ロジックが不要に混入・表示されないよう、ビルド時の静的ガードで除外する。

## 要件・仕様

- **環境変数の追加（`.env.example` / Vite ビルド設定）**
  - デモビルドを示すフラグ環境変数（例: `VITE_IS_DEMO=false`）を `.env.example` に追加する。
  - デフォルト（未指定または `'true'` 以外）は非デモビルドとして扱う。
- **非デモビルドからの除外**
  - `import.meta.env.VITE_IS_DEMO === 'true'` 等のビルド時静的ガードを用い、Rollup の Dead Code Elimination によって非デモビルドからデモ専用表示ロジック・文言を除外する。
  - 既存 `src/domain/disclaimer.ts` の `DISCLAIMER_SECTIONS` にはデモ用文言を入れない（Task 03 と役割分離する）。
- **デモビルド時のリロードごと通知と常時表示**
  - 閲覧や操作確認を過度に妨げない非ブロッキングな形式として、既存の常駐通知（`notificationsStore.pushPersistentNotification`）でリロードごとに注意書きを登録する（`alsoToast: true`、閉じても `localStorage` 等に永続化しない）。
  - `TopActionBar.tsx` に常時表示のコンパクトな `DEMO` バッジを配置し、PC・モバイル双方で画面上部にデモ環境であることを示す（クリック時は注意書き／通知を確認できる導線にする）。
  - ビルド時の `<title>` に `[DEMO] ` プレフィックスを付与する（`vite.config.ts` / `src/domain/headMeta.ts`。既に `[DEMO]` で始まる場合の重複付与は避ける）。
  - 通知文言は以下の `title`（英語統一）＋ `message`（英語・日本語併記）とする。デモ初回表示時は利用者が言語設定を変更する前の段階であるため、例外として日英併記を採用し、法的な免責表現ではなくデモ環境であることの注意書きを前面に出す。
    - `title`: `This is a demo environment`
    - `message`:
      - `This site is continuously updated to the latest version for preview purposes. Breaking changes may affect or clear your local and remote data. Please avoid storing important data here, or keep backups using Export.`
      - （改行して併記）`このサイトは動作確認用のデモ環境であり、常に最新版へ更新される。破壊的変更によりローカル・リモートデータが破損または消去される場合があるため、重要なデータは保存せず、必要な場合は Export でバックアップすること。`
- **ドキュメント・テスト**
  - `docs/design_spec.md` および `README.adoc` の環境変数一覧・説明へ新フラグを追記する。
  - デモフラグ判定・通知登録ロジック・`<title>` の `[DEMO]` 付与ロジック（`src/domain/headMeta.test.ts`）を単体テストで検証する。
  - 非デモビルドでデモ用文字列がバンドル出力（`dist/assets/`）へ含まれないことを確認する。

## 完了条件

- `VITE_IS_DEMO=true` でビルド・起動したときのみ、`<title>` への `[DEMO]` 付与、`TopActionBar.tsx` の常時 `DEMO` バッジ、およびリロードごとの常駐通知が表示されること。
- 非デモビルド（未指定または `false`）でデモ専用ロジック・文言・バッジが `dist/assets/` に含まれず、画面・`<title>` にも表示されないこと。
- `npm test` および `npm run build` がパスすること。
- ストア層・`src/App.tsx`・`TopActionBar.tsx` 等の結合面を変更する場合は、`npm run build` 後に `npx playwright test --project=blink` がパスすること。
