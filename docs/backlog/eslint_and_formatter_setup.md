# ESLint / フォーマッタ導入と CI 連携

## 概要
コード品質とスタイルの機械的検証を行うため、ESLint およびフォーマッタを導入し、`package.json` のスクリプトと `.gitlab-ci.yml` に組み込む。

## 現状と課題
- `package.json` に `eslint` / `prettier` 等の静的解析ツールが含まれておらず、`lint` スクリプトが存在しない。
- `.gitlab-ci.yml` の `test_and_build` ジョブは `npm test` と `npm run build` のみを実行しており、Hook 依存配列や未使用コード以外の構文ルールが CI で検証されていない。
- `src/App.tsx`、`src/components/modal/NoteDetailModal.tsx`、`src/byos/remoteStorage.ts` に `// eslint-disable-next-line` コメントが残っているが、実際に ESLint でチェックされていないため妥当性や過不足が不明である。

## 対応方針
- `eslint`（`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` 等）とフォーマット設定（`prettier` 等）を導入する。
- `package.json` に `lint` スクリプトを追加し、既存の `// eslint-disable-next-line` 箇所（3 箇所）を含む全ファイルの警告・エラーを解消または妥当性を確認する。
- `.gitlab-ci.yml` の `test_and_build`（または独立ジョブ）に `npm run lint` を組み込む。
