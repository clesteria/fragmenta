# Task 01: CI ワークフローでの Cargo / Rust ビルドキャッシュ導入

## 目的

GitHub Actions の `desktop-ci.yml` および `desktop-release.yml` に Rust / Cargo ビルドキャッシュを導入し、毎回のクレートダウンロードと依存コンパイルにかかる実行時間を短縮する。

## 要件・仕様

- **キャッシュ導入対象**
  - `.github/workflows/desktop-ci.yml`（`ubuntu-22.04`）および `.github/workflows/desktop-release.yml` の `build-tauri` ジョブ（`macos-latest`, `ubuntu-22.04`, `windows-latest`）。
- **設定方針**
  - `dtolnay/rust-toolchain@stable` ステップ以降に `Swatinem/rust-cache@v2`（`workspaces: src-tauri`）を追加する。
  - `src-tauri/Cargo.lock` と `rustc` バージョンに基づく自動キー生成・肥大化防止（自前クレート成果物の除外）を活用し、`actions/cache` の手動キー管理は行わない。
  - Linux のシステム依存（`apt-get`）および `cargo install cargo-about` はキャッシュ対象外のまま維持する。

## 完了条件

- `.github/workflows/desktop-ci.yml` および `.github/workflows/desktop-release.yml` に `Swatinem/rust-cache@v2`（`workspaces: src-tauri`）が設定されていること。
- 導入後に `desktop-ci` / `desktop-release` を実行し、2 回目以降にキャッシュヒットして実行時間が短縮されることを確認すること。
- ワークフロー構文や既存ステップに影響がないこと。
