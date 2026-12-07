# Task 01: 標準 favicon の作成・ビルド時差し替えと HTML メタ情報整備

## 目的

アプリ標準の favicon を用意してタブ・ブックマーク時の視認性向上と `/favicon.ico` の 404 回避を行うとともに、セルフホスト時のカスタム favicon 差し替えや `VITE_APP_TITLE` のビルド時 `<title>` 反映により、初期ロード時のブランド表示を安定させる。

## 要件・仕様

- **標準 favicon の作成（`public/favicon.svg`）**
  - 付箋の重なりや角折れをモチーフにした軽量な SVG を作成する。
  - SVG 内メディアクエリ（`prefers-color-scheme: dark`）でライト／ダーク双方のブラウザ UI に適合させる。
- **ビルド時差し替え対応**
  - 環境変数 `VITE_FAVICON_URL`（未指定時は `./favicon.svg`）により、セルフホスト時に任意のアイコンへ差し替えられるようにする。
  - Vite プラグイン（`transformIndexHtml` 等）で `index.html` の `<link rel="icon">` を出力し、`src/vite-env.d.ts` および `.env.example` に `VITE_FAVICON_URL` を追記する。
- **初期 `<title>` のビルド時反映（タイトルちらつき防止）**
  - 現状 `index.html` の `<title>` が `fragmenta` 固定で、`App.tsx` マウント後に `VITE_APP_TITLE` で上書きしているため初期表示時にタイトルが一瞬切り替わる。
  - ビルド／開発サーバー配信時に `VITE_APP_TITLE` が設定されていれば `<title>` 初期値にも反映する。
- **ドキュメント更新**
  - `README.adoc` または `docs/design_spec.md` の環境変数一覧へ `VITE_FAVICON_URL` の仕様を追記する。

## 完了条件

- 開発サーバーおよび本番ビルドで favicon が表示され、`/favicon.ico` 等の不要な 404 が発生しないこと。
- `VITE_FAVICON_URL`・`VITE_APP_TITLE` 指定時にビルド成果物の `index.html` へ正しく反映されること。
- `npm test` および `npm run build` がパスすること。
