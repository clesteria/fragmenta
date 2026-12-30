# Task 02: `@tauri-apps/cli` の導入と Task 01 実機検証

## 目的

Task 01 で作成した Tauri デスクトップ基盤をローカル・CI で再現可能に起動・ビルドできるようにするため、`npm` のまま `devDependencies` に `@tauri-apps/cli` を導入し、Windows 互換の起動コマンド構成を整える。あわせて Task 01 で実装した Tauri デスクトップアプリの実機起動・ローカル永続化を検証する。

## 方針・経緯（`pnpm` 移行の見送り）

- 当初は複数リポジトリで Tauri CLI を扱う際のディスク消費と環境差を抑える目的で、本タスクに `npm` → `pnpm` 移行を含める予定だった。
- 検討の結果、以下の理由から v1.9.0 では `pnpm` を導入せず、本タスクは Task 01 の補助（`@tauri-apps/cli` 導入・ビルドコマンド整備・実機検証）に絞ることとした。
  - 単一パッケージかつ依存数の少ない Fragmenta では、`pnpm` 移行によるディスク・速度面のメリットが小さい（Tauri で容量を圧迫する主因は `src-tauri/target/` 側）。
  - `pnpm` 化は個別リポジトリ単位ではなく開発環境全体で統一して行うべき変更であり、今 v1.9.0 に混ぜると [scripts/thirdPartyLicenses.ts](../../../scripts/thirdPartyLicenses.ts) の symlink 対応や Node 26（`corepack` なし）環境でのツール管理・CI 変更まで抱え込んで重い。
  - 後から全リポジトリ統一のタイミングで実施しても問題ない。

## 要件・仕様

- **`@tauri-apps/cli` の導入**
  - `devDependencies` に `@tauri-apps/cli` を追加し、Web 版のランタイムバンドルおよび `THIRD-PARTY-LICENSES.txt` に影響させない。
  - [package.json](../../../package.json) の `scripts` に Tauri 起動・ビルド用コマンド（例: `tauri:dev` / `tauri:build`）を追加する。
- **Tauri ビルドコマンドの Windows 互換対応**
  - 現行 [src-tauri/tauri.conf.json](../../../src-tauri/tauri.conf.json) の `beforeDevCommand` / `beforeBuildCommand` は先頭に `VITE_TAURI=true` を置く POSIX 構文のため、[.github/workflows/desktop-release.yml](../../../.github/workflows/desktop-release.yml) の `windows-latest` ジョブで失敗する。
  - [vite.config.ts](../../../vite.config.ts) の `isTauri` 判定に `mode === 'tauri'`（または Tauri CLI が自動付与する `process.env.TAURI_ENV_PLATFORM`）を追加し、`beforeDevCommand` / `beforeBuildCommand` から先頭の `VITE_TAURI=true` を外して macOS / Linux / Windows 全 OS で動作する形にする。
- **Task 01 実装の実機検証（Task 01 から移管）**
  - `npm run tauri:dev` および `npm run tauri:build` でオフライン起動・動作を確認する。
  - Local ワークスペース一覧・表示設定・Card・画像添付・再起動後のデータ保持が、WebView キャッシュ（`localStorage` / IndexedDB）ではなくローカル JSON ファイル＋画像ディレクトリ経由で動作することを確認する。
  - Tauri 上で外部リンク（システムブラウザ起動）・エクスポート保存・環境別免責文言・ライセンス表示ビューが動作することを確認する。
- **免責事項（Disclaimer）表示形式の統一**
  - Task 02 の実機確認を踏まえ、[src/components/modal/DisclaimerModal.tsx](../../../src/components/modal/DisclaimerModal.tsx) を枠付きモーダルから [src/components/modal/AboutModal.tsx](../../../src/components/modal/AboutModal.tsx) の Third-party licenses 表示と同じ全画面スクロールビュー（黒透過背景・枠無し）へ統一する。
  - 共通の全画面オーバーレイ部品を [src/components/ui/FullScreenTextDialog.tsx](../../../src/components/ui/FullScreenTextDialog.tsx) に抽出し、免責事項は `<pre>` ではなく読みやすい見出し（`h2`）・段落（`p`）のマークアップ（`max-w-2xl`・`text-sm`）で表示する。

## 完了条件

- `npm ci` で依存関係が再現でき、`npm run format:check`, `npm run lint`, `npm test`, `npm run build`, `npx playwright test --project=blink` がパスすること。
- `@tauri-apps/cli` が `devDependencies` に入り、Web 版バンドル・`THIRD-PARTY-LICENSES.txt` に混入していないこと。
- `src-tauri/tauri.conf.json` の `beforeDevCommand` / `beforeBuildCommand` が POSIX 環境変数構文に依存していないこと。
- Tauri 開発モードおよびデスクトップビルドで、オフライン起動・ローカル永続化（再起動後の保持）・外部リンク・エクスポート保存が動作すること（`.app` で確認済み）。
- 免責事項（Disclaimer）が Third-party licenses と同じ黒透過背景・枠無しの全画面スクロールビュー上で見出し・段落マークアップにより表示され、日英・Web/デスクトップの出し分けが維持されていること。
