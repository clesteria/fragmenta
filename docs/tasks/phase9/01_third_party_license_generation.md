# Task 01: サードパーティライセンス一覧のビルド時生成

## 目的

本番ビルド成果物に同梱されるランタイム依存ライブラリのライセンス・著作権表示を自動抽出し、静的ファイル（`THIRD-PARTY-LICENSES.txt`）として出力する仕組みを整備する。

## 要件・仕様

- **抽出対象の範囲**
  - `devDependencies`（Vitest / Vite / TypeScript 等）は除外し、ランタイムの `dependencies` とその推移的依存パッケージのみを対象とする。
- **ライセンス出力処理（`scripts/` または Vite プラグイン）**
  - `node_modules/` 内の各パッケージの `package.json`（`name`, `version`, `license`, `author`）および `LICENSE*` / `COPYING*` ファイルを読み取り、1つのテキストファイルへ整形する。
  - `vite build` 実行時に `dist/THIRD-PARTY-LICENSES.txt`（および開発サーバー `vite dev` でも `./THIRD-PARTY-LICENSES.txt` で参照可能）として配信できるようにする。
- **品質・テスト**
  - ライセンス抽出・整形ロジックの純粋関数に対して単体テストを作成し、パッケージ名・バージョン・ライセンス本文が含まれることを検証する。

## 完了条件

- `npm run build` 実行後、`dist/THIRD-PARTY-LICENSES.txt` に全ランタイム依存パッケージのライセンス情報が出力されること。
- 単体テストがパスすること。
