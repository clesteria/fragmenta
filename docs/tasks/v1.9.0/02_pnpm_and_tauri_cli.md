# Task 02: pnpm 移行と `@tauri-apps/cli` の導入

## 目的

複数リポジトリで Tauri CLI を扱う際のディスク消費と環境差を抑えるため、パッケージマネージャを `npm` から `pnpm` へ移行し、`devDependencies` に `@tauri-apps/cli` を導入する。あわせて Task 01 で実装した Tauri デスクトップアプリの実機起動・ローカル永続化を検証する。

## 要件・仕様

- **pnpm への移行**
  - `package-lock.json` を削除し、`pnpm-lock.yaml` を生成する。
  - [package.json](../../../package.json) に `packageManager` フィールドを指定し、`allowScripts` を pnpm のスクリプト制御設定へ移行する。
  - [.prettierignore](../../../.prettierignore) の `package-lock.json` を `pnpm-lock.yaml` へ差し替える。
  - [.github/workflows/ci.yml](../../../.github/workflows/ci.yml) および [.github/workflows/desktop-release.yml](../../../.github/workflows/desktop-release.yml) の `npm ci` / `npm run ...` / キャッシュキーを pnpm 前提へ更新する。
  - [src-tauri/tauri.conf.json](../../../src-tauri/tauri.conf.json) の `beforeDevCommand` / `beforeBuildCommand` を `pnpm run dev` / `pnpm run build` へ更新する。
- **`@tauri-apps/cli` の導入**
  - `devDependencies` に `@tauri-apps/cli` を追加し、Web 版のランタイムバンドルおよび `THIRD-PARTY-LICENSES.txt` に影響させない。
  - `package.json` の `scripts` に Tauri 起動・ビルド用コマンド（例: `tauri:dev` / `tauri:build`）を追加する。
- **Task 01 実装の実機検証（Task 01 から移管）**
  - `pnpm run tauri:dev` および `pnpm run tauri:build` でオフライン起動・動作を確認する。
  - Local ワークスペース一覧・表示設定・Card・画像添付・再起動後のデータ保持が、WebView キャッシュ（`localStorage` / IndexedDB）ではなくローカル JSON ファイル＋画像ディレクトリ経由で動作することを確認する。
  - Tauri 上で外部リンク（システムブラウザ起動）・エクスポート保存・環境別免責文言・ライセンス表示ビューが動作することを確認する。

## 完了条件

- `pnpm install --frozen-lockfile` で依存関係が再現でき、`pnpm run format:check`, `pnpm run lint`, `pnpm test`, `pnpm run build`, `npx playwright test --project=blink` がパスすること。
- `@tauri-apps/cli` が `devDependencies` に入り、Web 版バンドル・`THIRD-PARTY-LICENSES.txt` に混入していないこと。
- Tauri 開発モードおよびデスクトップビルドで、オフライン起動・ローカル永続化（再起動後の保持）・外部リンク・エクスポート保存が動作すること。
