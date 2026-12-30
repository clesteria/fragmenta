# Task 06: CI/CD ワークフロー全体の見直し・整理と自動リリース構築

## 目的

`.github/workflows/` 配下のワークフロー構成（命名粒度・トリガー条件・CI とリリース/配布の責務分離）を整理し、`main` マージ起点で共通検証・Web 検証・Desktop 検証・`prod` 反映・Desktop 3 OS ビルド＆GitHub Release 公開が安全に自動実行される状態にする。

## 要件・仕様

- **ワークフロー構成と責務分離（`.github/workflows/`）**
  - PR は運用しないため `pull_request` トリガーは置かず、`main` push（マージコミット単位）を唯一の自動起点とする。
  - 既存の `ci.yml` および `desktop-release.yml` の `push.tags: ['v*']` トリガーを撤去し、以下の 4 ファイル構成に再編する。
    - `release.yml`（統合 CD・`main` push 起点、`permissions: { contents: write }`）:
      - `concurrency`（`group: release-${{ github.ref }}`, `cancel-in-progress: false`）を設定し、連続 `main` push 時の `prod` 反映・Release 作成の競合を防ぐ。
      - **共通チェック**（全パターンで実行）: 3 ファイル間のバージョン整合チェック（`package.json` / `src-tauri/tauri.conf.json` / `src-tauri/Cargo.toml` の `[package]` セクション `version`）、`npm run format:check`、`npm run lint`、および変更差分検出。
      - 変更差分とリモートタグ（`git ls-remote --tags origin "refs/tags/v<version>"`）の有無に応じて `web-ci.yml` / `desktop-ci.yml` / `prod` 反映（`git push origin HEAD:refs/heads/prod`）/ `desktop-release.yml` を呼び出す。
      - `web-ci` / `desktop-ci` が差分条件でスキップされた場合でも後続ジョブが正しく動くよう `!failure() && !cancelled()` と出力フラグで実行条件を制御し、検証通過後の `push-prod` と `desktop-release` は **直列実行**（`push-prod` が必要な場合はその成功後に `desktop-release` を開始し、`push-prod` がスキップされる場合は検証通過後に `desktop-release` を開始する。Cloudflare 側の非同期デプロイ完了までは待たない）とする。
    - `web-ci.yml`（検証 CI・Web / フロントエンド、`permissions: { contents: read }`）: `workflow_call` で実行。`npm test`・`npm run build`・`npx playwright test --project=blink`（Web および Tauri モック E2E を含む）を実行する。現行 `ci.yml` の Playwright ブラウザキャッシュ（`~/.cache/ms-playwright`）および失敗時のレポートアップロード（`playwright-report/` / `test-results/`、`retention-days: 3`）を引き継ぐ。
    - `desktop-ci.yml`（検証 CI・Desktop / Rust、`permissions: { contents: read }`）: `workflow_call` で実行。`src-tauri/**` や Desktop 関連ワークフロー変更時に `ubuntu-22.04` 1 OS のみで Linux 依存導入＋`tauri::generate_context!()` の `frontendDist: "../dist"` 検査を通すための空 `dist/` 作成（`mkdir -p dist`）＋`cargo test --manifest-path src-tauri/Cargo.toml` を実行する。
    - `desktop-release.yml`（配布 CD・Desktop 3 OS、`permissions: { contents: write }`）: `workflow_call` および `workflow_dispatch` のみで実行し、以下の **2 段構成** とする。
      1. `build-tauri`: macOS / Linux (`ubuntu-22.04`) / Windows の 3 OS 並列（`fail-fast: false`）で `tauri-apps/tauri-action` による Release 作成を使わず、`VITE_TAURI=true` および `FRAGMENTA_RUST_LICENSES_FILE` を設定して `npm run tauri:build` を直接実行し、配布用バンドル成果物を GitHub Actions の Artifact にアップロードする（この段階では Release を作成しない）。対象成果物は macOS: `.dmg`、Linux: `.deb` / `.rpm` / `.AppImage`、Windows: `.msi` / `.exe`（`*-setup.exe`）とする。
      2. `publish-release`: `needs: build-tauri`（**3 OS すべて成功した場合のみ**実行）。3 ファイル間のバージョン整合チェック（`workflow_dispatch` 単体起動時の保護）を行ったうえで全 OS の Artifact をダウンロードして成果物が空でないことを確認し、`gh release create` で 1 回だけ GitHub Release（タグ: `v<version>`、タイトル: `fragmenta v<version>`、本文: なし / `--notes ""`）を作成・公開する（1 OS でも失敗した場合や既存タグ・Release がある場合はワークフロー全体が失敗し、不完全な Release や上書きは行われない）。
- **`main` push 時の実行条件マトリクス**
  - 変更検出は全変更ファイルを走査して `run_web_ci` / `run_desktop_ci` / `push_prod` / `release_desktop` を独立した出力として集約する（途中 `break` せず、Web / 共通と `src-tauri/*` の同時変更を漏れなく検出する）。`BASE_SHA` が空・ゼロ SHA・履歴に存在しないフォールバック時は安全側（`run_web_ci=true`, `run_desktop_ci=true`, `push_prod=true`、`refs/tags/v<version>` 未作成なら `release_desktop=true`）とする。
    - **ドキュメント・非実行ファイルのみ**（`docs/*`, `.agents/*`, `README*.adoc`, `*.md`, Prettier 設定, `LICENSE`, `.gitignore`, `.env.example`）: 共通チェックのみ。Web 検証・Desktop 検証・`prod` 反映・3 OS リリースはスキップ。
    - **Web / 共通コード変更**（`src/*`, `index.html`, `package.json` 等）: 共通チェック + `web-ci.yml` → `push_prod` 実行。`refs/tags/v<version>` が未作成なら `desktop-release.yml` 実行。
    - **Tauri 固有のみ変更**（`src-tauri/*`）: 共通チェック + `desktop-ci.yml` 実行。`prod` 反映はスキップ。`refs/tags/v<version>` が未作成なら `desktop-release.yml` 実行。
    - **Web / 共通 ＋ Tauri 固有の両方変更**: 共通チェック + `web-ci.yml` + `desktop-ci.yml` → `push_prod` 実行。`refs/tags/v<version>` が未作成なら `desktop-release.yml` 実行。
    - **CI ワークフローのみ変更**（`.github/*`）: 共通チェック + `web-ci.yml`（および `desktop-*.yml` / `release.yml` 変更時は `desktop-ci.yml`）実行。`prod` 反映・3 OS リリースはスキップ。
- **過去履歴・タグの扱い**
  - 過去のマージコミットメッセージ（`Merge branch 'v.X.Y.Z'`）の書き換えは行わない。
  - 過去リリース（`v0` 期・`v1.0.0`〜`v1.9.0`）への Git タグ付与は行わない。
  - `release.yml` 内での自前の `git tag` 付与ステップは設けず、3 OS 全成功時の GitHub Release 作成・公開によってタグ（`v<version>`）を確定させる。
- **ドキュメント参照の同期**
  - ワークフロー構成・仕様変更に伴う `README.adoc` / `README_ja.adoc` / `docs/design_spec.md` の更新は `version-close` で一括反映する。

## 完了条件

- `.github/workflows/` が `release.yml` / `web-ci.yml` / `desktop-ci.yml` / `desktop-release.yml` の 4 ファイル構成へ整理され、旧 `ci.yml` および `desktop-release.yml` の `push.tags: ['v*']` が撤去されていること。
- `pull_request` トリガーがなく、`main` push を起点に共通チェック・差分に応じた検証・`prod` 反映・3 OS ビルド＆全成功時のみ 1 回限りの Release 公開が実行される定義になっていること。
- `package.json` / `src-tauri/tauri.conf.json` / `src-tauri/Cargo.toml` の 3 ファイル間のバージョン整合チェックが組み込まれていること。
- 全ワークフロー YAML のフォーマット（`npm run format:check`）および `npm test`・`npm run build` がパスすること。
