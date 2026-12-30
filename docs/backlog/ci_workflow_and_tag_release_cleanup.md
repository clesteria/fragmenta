# Git タグ運用の導入と CI/CD ワークフロー全体の見直し・整理

- **想定区分（目安）**: OTHER

## 概要

Git 標準のタグ（`v*`）をリリース識別子として採用しつつ、既存の `.github/workflows/` 配下のワークフロー構成（命名粒度・トリガー条件・CI とリリース/配布の責務分離）を整理する。

## 現状と課題

- **タグ運用の不在とトリガー不整合**:
  - リポジトリに Git タグが存在せず、Web 本番反映は [.github/workflows/ci.yml](../../.github/workflows/ci.yml) 末尾の `git push origin HEAD:refs/heads/prod` で運用している。
  - [.github/workflows/desktop-release.yml](../../.github/workflows/desktop-release.yml) は `push.tags: ['v*']` と `workflow_dispatch` をトリガーとしているため、タグを打たない現行フローでは自動発火しない。
- **CI（検証）と CD/Release（公開・配布）の混在**:
  - [.github/workflows/ci.yml](../../.github/workflows/ci.yml) が Web の検証（format / lint / test / build / Playwright）と本番ブランチ（`prod`）への push を 1 ファイルで兼ねている。
  - [.github/workflows/desktop-release.yml](../../.github/workflows/desktop-release.yml) が 3 OS ビルド検証と `tauri-apps/tauri-action@v0` による Draft Release 作成を兼ねており、`src-tauri/*` や `VITE_TAURI=true` 関連を変更して `main` へマージしてもビルド・Rust テストが自動検証されない。
- **ファイル名・粒度の不揃い**:
  - `ci.yml`（汎用的・Web 検証＋Web 反映）と `desktop-release.yml`（対象限定・ビルド＋Release 作成）で命名規則と責務の粒度が揃っていない。
- **関連ドキュメントへの影響**:
  - [README.adoc](../../README.adoc) および [README_ja.adoc](../../README_ja.adoc) が `.github/workflows/desktop-release.yml` を直接参照している。

## 対応方針

- **タグ運用の定義**:
  - 手動でのタグ付与をトリガーにするのではなく、既存の「`main` マージ＝リリース」の運用を維持する。
  - `main` push を起点としたワークフロー内で、変更差分に応じて `prod` 反映・Desktop ビルド（`workflow_call` 等）・記録用の `vX.Y.Z` タグ付与を自動化する（`GITHUB_TOKEN` の制約を避けるため、`push.tags` を後続ワークフローのトリガーにはしない）。
- **ワークフローの責務分離と命名統一**:
  - 対象（Web / Desktop）とフェーズ（検証 CI / リリース・配布 CD）の粒度が揃うようにファイル名・トリガーを再設計する（例: `web-ci.yml` / `desktop-ci.yml` / `desktop-release.yml` 等）。
  - PR は検証のみ、`main` push は検証および差分に応じた `prod` 反映・Desktop 配布（`workflow_dispatch` 併用可）とする。
- **過去リリースへの Git タグ付与**:
  - ワークフローから `push.tags: ['v*']` を撤去した後、過去のリリースコミット（`Merge branch 'v.X.Y.Z'`）に遡って `vX.Y.Z` の Git タグを付与する。
  - 過去バージョンの GitHub Releases は作成せず、履歴の一貫性・参照性確保のための Git タグ付与のみ行う。
- **Tauri 検証の組み込み**:
  - `src-tauri/*` 等が変更された PR / `main` push で、Release 作成を伴わないビルド・`cargo test` 検証が走るようにする。
- **参照更新**:
  - ワークフロー名変更に合わせて [README.adoc](../../README.adoc)・[README_ja.adoc](../../README_ja.adoc) 等の参照パスを更新する。
