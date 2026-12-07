# Task 02: ESLint / フォーマッタ導入と CI 連携

## 目的

コード品質とスタイルの機械的検証を行うため、ESLint およびフォーマッタ（Prettier）を導入し、`package.json` のスクリプトと `.gitlab-ci.yml` に組み込む。

## 要件・仕様

- **静的解析・フォーマッタの導入**
  - `eslint`（`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`）および `prettier`（または同等設定）を `devDependencies` へ追加し、設定ファイルを作成する。
  - `package.json` に `lint` スクリプト（および必要に応じ `format:check` スクリプト）を追加する。
- **既存抑制コメントと違反の解消**
  - `src/App.tsx`、`src/components/modal/NoteDetailModal.tsx`、`src/byos/remoteStorage.ts` に残っている `// eslint-disable-next-line` コメントの妥当性を検証する。
  - 既存の全ソースコードに対して `npm run lint` がエラー 0 件で通過するよう調整する（挙動は変えない）。
- **CI パイプラインへの組み込み**
  - `.gitlab-ci.yml` の `test_and_build`（または独立ジョブ）で `npm run lint` が実行されるようにする。

## 完了条件

- `npm run lint` がエラー 0 件で完了すること。
- `.gitlab-ci.yml` に lint 実行ステップが含まれていること。
- `npm test` および `npm run build` がパスすること。
