# Task 04: SolidJS 構成に基づく初期バンドル分割・遅延ロードの見直し

> [!NOTE]
> `docs/backlog/pending/initial_bundle_lazy_loading.md` を SolidJS 移行後の実態（初期メインチャンク `index-*.js` 約 300 KB / gzip 約 83 KB、`vendor-solid` 約 31 KB）に合わせて再設計したタスク。関連する構造整理として [app_tsx_responsibility_split.md](../../../backlog/pending/app_tsx_responsibility_split.md) も参照。

## 目的

SolidJS では JSX がテンプレート文字列・DOM 命令へ展開されるため、ランタイム（`vendor-solid`）が軽量な反面、初期ロードに含まれるコンポーネント・ストアが増えるほど初期チャンク `index-*.js` が膨らみやすい。Hooks のトップレベル呼び出し制約がない SolidJS ストア構造を活かし、初期表示に不要な UI コンポーネント・モード限定ストア・エクスポート処理の遅延ロード化によって初期バンドルサイズと起動時パースコストを削減する。

## 要件・仕様

- **1. 条件付き UI・残余モーダルの `lazy()` 分離**
  - [App.tsx](../../../../src/App.tsx) / [AppModals.tsx](../../../../src/components/modal/AppModals.tsx) において、通常起動時に表示されない条件付き UI（`RemoteMigrationModal`, `PublicConfigConflictModal`, 選択時のみ表示される `BulkActionBar`, タグ整理時のみ表示される `TagManageBar` 等）について、`lazy()` 分離の適用可否と効果を確認し、初期チャンクから切り離す。
- **2. モード限定ストア・外部プロバイダ実装の動的 `import()`**
  - `local` 保存モード時には使用されない BYOS リモート同期ストア（`byosSyncStore`）およびリモートプロバイダ実装（`GitLabStorageProvider`, `S3StorageProvider` + `s3SigV4` 等）について、`remote` モード有効時または必要時にのみ動的 `import()` で読み込む構成へ整理する。
  - エクスポート／インポート操作時のみ実行される `dataTransferStore` や関連ドメイン処理（`buildWorkspaceJsonExport`, `parseImportedWorkspaceJson` 等）を操作トリガ時の動的 `import()` へ切り替える。
- **3. バンドル計測と副作用・整合性検証**
  - 分割前後の `npm run build` 出力（`index-*.js` および新規チャンクサイズ）と、動的ロード時の初回操作レスポンス・ローディングフォールバックを計測・確認する。
  - `vite-plugin-solid` / `rollupOptions.output.manualChunks` との整合を維持する。

## 完了条件

- 初期バンドル `index-*.js` から初期表示不要な条件付き UI・モード限定ストア・エクスポート処理が分離され、ビルド成果物サイズが削減されていること。
- `local` / `remote` 切り替え、インポート／エクスポート、一括操作等の既存機能がすべて維持されていること。
- `npm test`、`npm run lint`、`npm run build`、および `npm run test:e2e` がパスすること。
