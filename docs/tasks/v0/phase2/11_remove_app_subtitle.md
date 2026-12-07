# Task 11: 未使用環境変数 `VITE_APP_SUBTITLE` の痕跡削除

## 目的

Task 09 でサイドバーヘッダーのタイトル・サブタイトル固定表示を廃止したことに伴い、参照されなくなったアプリ独自環境変数 `VITE_APP_SUBTITLE` の型定義・設定テンプレート・ドキュメント記載を削除して整合性を保つ。

## 要件・仕様

- **型定義の整理（`src/vite-env.d.ts`）**
  - `ImportMetaEnv` から `readonly VITE_APP_SUBTITLE?: string` を削除する。
- **設定テンプレートの整理（`.env.example`）**
  - `VITE_APP_SUBTITLE=` の行を削除する。
- **ドキュメントの整理（`README.adoc`）**
  - 環境変数一覧テーブルから `VITE_APP_SUBTITLE` の行を削除する。
  - `VITE_APP_TITLE` の説明を現在の仕様（「ブラウザタブに表示するアプリ名」）に合わせて更新する。

## 完了条件

- リポジトリ内のソース・設定テンプレート・README から `VITE_APP_SUBTITLE` の記載が削除されていること（過去のフェーズタスク記録を除く）。
- `npm test` および `npm run build` がエラーなく完了すること。
