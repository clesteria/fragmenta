# Task 05: カラーテーマに応じたスクロールバー配色対応

## 目的

ダークテーマ適用時にもブラウザ既定の白いスクロールバーが目立ってしまう問題を解消し、ライト／ダーク各テーマのセマンティックカラー変数に馴染むスクロールバー表示へ統一する。

## 要件・仕様

- **`color-scheme` のテーマ連動**
  - `src/index.css` の `:root` に `color-scheme: light;`、`.dark` に `color-scheme: dark;` を設定し、OS テーマとアプリ内テーマが異なる場合でもネイティブ UI（スクロールバー等）の明暗をアプリテーマに合わせる。
- **テーマ変数ベースのスクロールバー配色**
  - `src/index.css` にスクロールバー用のテーマ変数（または既存の `--th-border` / `--th-border-strong` / `--th-bg` 等）を用いた配色定義を追加する。
  - 標準プロパティ（`scrollbar-color` / `scrollbar-width`）および WebKit 系疑似要素（`::-webkit-scrollbar`, `::-webkit-scrollbar-track`, `::-webkit-scrollbar-thumb`, `::-webkit-scrollbar-thumb:hover`）を設定し、`.no-scrollbar` の非表示指定を壊さないよう共存させる。

## 完了条件

- ライト／ダークテーマ切り替え時、メイン領域・サイドバー・モーダル内のスクロールバーがそれぞれのテーマ基調に沿った色合いで描画されること。
- パンくずバー等の `.no-scrollbar` 指定箇所は引き続きスクロールバーが非表示のままであること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
