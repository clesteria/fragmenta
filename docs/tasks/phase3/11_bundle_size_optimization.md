# Task 11: フロントエンドバンドルサイズの最適化

## 目的

ビルド時のチャンクサイズ警告（500 kB 超過）を解消し、特に閲覧専用ユーザーや初回アクセス時のロード速度・キャッシュ効率を改善する。

## 要件・仕様

- **`dynamic import()` による遅延読み込み**
  - `src/domain/export.ts` 等にある `JSZip` を `await import('jszip')` による動的インポートへ変更し、エクスポート・インポート実行時のみ読み込むようにする。
  - 初回表示に不要なモーダル群（`SettingsModal`, `WorkspaceModal`, `NoteSortOrderModal`, `ImageLightboxModal` 等）を `React.lazy` 等で遅延ロード化する。
- **`manualChunks` によるベンダー分割（必要に応じて）**
  - `vite.config.ts` の `build.rollupOptions.output.manualChunks` を調整し、React 本体・Markdown 関連（`react-markdown` / `remark-gfm`）・アプリコードのキャッシュ効率を高める。

## エッジケース・制約

- `chunkSizeWarningLimit` の引き上げのみによる警告の握りつぶしは行わないこと。
- 遅延読み込み時のローディングフォールバックで UI が不自然にチラつかないこと。

## 完了条件

- `npm run build` 時の 500 kB 超過警告が解消され、エクスポート・各種モーダルが従来通り動作すること。
