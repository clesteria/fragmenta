# Task 01: Tauri デスクトップ基盤とローカル永続化の導入

## 目的

PC での完全オフライン起動とブラウザキャッシュ消去に依存しないデータ永続化を実現するため、macOS / Linux / Windows を対象とした Tauri 2 デスクトップ基盤と、ローカル JSON ファイル＋画像ディレクトリによる永続化実装を導入する。

## 要件・仕様

- **Tauri 2 ビルド基盤と対象 OS**
  - 既存の完全静的 SPA（`base: './'`、`vite build` 成果物）をバンドルに同梱する Tauri 2 プロジェクト構成（`src-tauri/`）を同一リポジトリ内に追加する。
  - 対象 OS は macOS / Linux / Windows とする。コード署名・公証はスコープ外（未署名ビルド前提）とし、初回起動時の警告（Gatekeeper / SmartScreen）と回避手順のドキュメント反映（`README.adoc` / `README_ja.adoc`）およびローカル永続化仕様の反映（`docs/design_spec.md`）は、Task 01〜04 完了後の `version-close` でまとめて実施する。
  - Web 版のビルド・動作・テスト（`npm run build`, `npm test`, E2E）を壊さないよう、Tauri 固有のコードは実行環境判定・アダプタ層で分離する。
  - **バンドル・Lint / Format 分離**:
    - [eslint.config.js](../../../eslint.config.js) の `ignores` と [.prettierignore](../../../.prettierignore) に `src-tauri` を追加する。
    - `@tauri-apps/api` 等の Tauri 固有パッケージは動的 import 等で分離し、Web 版の初期バンドルサイズへ影響させない。
  - **CSP 管理**:
    - Tauri ビルド時は [vite.config.ts](../../../vite.config.ts) の `<meta>` CSP 注入をスキップし、`src-tauri/tauri.conf.json` の `app.security.csp` で一元管理する（Web 版の `<meta>` CSP と二重適用されて IPC がブロックされるのを防ぐ）。
- **ローカルファイル永続化（スナップショット・画像・設定メタデータ）**
  - 既存の純粋 TypeScript 層の抽象インターフェース（[src/storage/snapshotStore.ts](../../../src/storage/snapshotStore.ts) の `SnapshotStore`、[src/storage/imageStore.ts](../../../src/storage/imageStore.ts) の `ImageStore`）を実装する Tauri 向けストアを追加する。
  - **スナップショット**: ワークスペースごとのスナップショット（`notes` / `decks` / `revision` / メタ情報等）は JSON ファイルとしてアプリデータ領域へ保存する。ファイル名はワークスペース ID を識別しつつ BYOS キー衝突を防ぐ形式（例: `<workspaceId>__<sha256短縮ハッシュ>.json`）とし、パストラバーサル（`..` や区切り文字等）を拒否する。
  - **添付画像**: 画像ディレクトリ配下のバイナリファイルとして保存する。`imageId` からファイル名へ変換する経路でもスナップショットと同様にパストラバーサル（`..` や区切り文字等）を拒否する。Tauri 版 `ImageStore` では Web 版（`IndexedDbImageStore`）の 50MB LRU 上限に影響させずに上限を緩和（または自動退避を抑制）し、OS 間で挙動がブレないメタ管理で `listIds()` / `evictLru()` / `protectedImageIds` の契約を維持する。
  - **設定・ワークスペース一覧（`localStorage` 相当）**: ワークスペース一覧・表示設定・テーマ・言語・BYOS 接続設定等、Web 版で `localStorage` に保存しているデータもローカル JSON へ永続化する。薄い同期 KV ラッパー（例: `src/storage/kvStore.ts`）を導入し、既存の `localStorage` 直参照（[src/stores/themeStore.ts](../../../src/stores/themeStore.ts)・[src/hooks/useTheme.ts](../../../src/hooks/useTheme.ts)・[src/stores/localeStore.ts](../../../src/stores/localeStore.ts)・[src/domain/i18n.ts](../../../src/domain/i18n.ts)・[src/stores/workspacesStore.ts](../../../src/stores/workspacesStore.ts)・[src/hooks/useViewPreferences.ts](../../../src/hooks/useViewPreferences.ts)・[src/byos/config.ts](../../../src/byos/config.ts)・[src/byos/oauthPkce.ts](../../../src/byos/oauthPkce.ts)・[src/byos/s3Credentials.ts](../../../src/byos/s3Credentials.ts)・[src/stores/byosAuthStore.ts](../../../src/stores/byosAuthStore.ts)・[src/repositories/dataTransfer.ts](../../../src/repositories/dataTransfer.ts)）を差し替える。Web 版は `localStorage` へ直接委譲し、Tauri 版は起動時にファイルからハイドレートしたインメモリ `Map` を基準として更新時に非同期でファイルへ書き出すことで、同期 API 互換と WebView 側 `localStorage` への認証情報混入防止を両立する。
    - **テーマちらつき防止**: [public/theme-init.js](../../../public/theme-init.js) は `<head>` 内の同期スクリプトで非同期 IPC を待てないため、Tauri 版では `settings.json` をマスターとしつつ非機密の 2 キー（`fragmenta_theme_v1` / `fragmenta_accent_v1`）のみハイドレート時・更新時に `localStorage` へベストエフォートでミラー同期し、初回描画のちらつき（FOUC）を防ぐ。
    - **非同期書き出しの直列化**: `kvStore` から `settings.json` / `credentials.json` への非同期書き出しは、連続更新で古い内容が新しい内容を上書きしないよう直列化（キューまたは最新スナップショットの順次書き出し）する。
    - **認証情報の分離保存**: 現行コードでは `byosConfig.s3SecretAccessKey` がワークスペース一覧（`fragmenta_workspaces_v1`）や `fragmenta_byos_config_v1` にも含まれるため、保存時は認証系キー（`fragmenta_byos_s3_credentials_v1`・`fragmenta_byos_oauth_tokens_v1`・`fragmenta_byos_oauth_token_v1`）および `byosConfig.s3SecretAccessKey` を除外した設定ファイル（`settings.json`）と、認証情報専用ファイル（例: `credentials.json`、Unix 系ではパーミッション `0600` 相当）に分けて保存し、起動時に再結合する（OS キーチェーン隔離はスコープ外）。
  - 書き込み中のクラッシュ等によるファイル破損を防ぐため、すべてのファイル書き込みは一時ファイルへ書き出してからアトミックに置換（リネーム）する。
  - SQLite 化・全件メモリ読み込みからの脱却は本タスクのスコープ外とし、現行の `SnapshotStore` / `ImageStore` 契約を維持する。
- **Tauri WebView 固有の UI 挙動・文言整合**
  - **外部リンク（`target="_blank"`）**: [src/components/MarkdownRenderer.tsx](../../../src/components/MarkdownRenderer.tsx) や [src/components/modal/AboutModal.tsx](../../../src/components/modal/AboutModal.tsx) の外部リンク（`http:` / `https:` URL に限定）をシステムブラウザで開く共通仕組みを導入する（Task 04 の OAuth 認可ページ起動でも再利用する）。
  - **サードパーティライセンス表示（`./THIRD-PARTY-LICENSES.txt`）**: [src/components/modal/AboutModal.tsx](../../../src/components/modal/AboutModal.tsx) の `target="_blank"` リンクを廃止し、Web・Tauri 共通で黒透過背景・枠無しの全画面スクロールビュー（テキスト取得して `<pre>` 等でプレーンテキスト描画）に統一する。`THIRD-PARTY-LICENSES.txt` はリポジトリへコミットせずビルド時に出し分ける構成とし、Web ビルドは従来通り npm ランタイム依存のみを生成（`@tauri-apps/*` が `dependencies` に入る場合は除外）、Tauri ビルド時は npm 分に加えて Rust クレート分（`cargo-about` 等で生成）を追記して同梱する。
  - **エクスポート（`<a download>`）**: Web 版は従来の `<a download>` を維持し、Tauri 実行時は単体エクスポートをファイル保存ダイアログ＋Rust 側ファイル書き込み、全ワークスペース一括エクスポート（[src/stores/dataTransferStore.ts](../../../src/stores/dataTransferStore.ts)）をフォルダ選択ダイアログ 1 回での一括書き出しへ切り替える。
  - **免責文言**: [src/domain/disclaimer.ts](../../../src/domain/disclaimer.ts) のデータ保存先に関する説明を Web 版（`localStorage` / `IndexedDB`）と Tauri 版（ローカルのアプリデータ領域）で出し分ける。
- **CI / リリースビルド**
  - 既存の Web CI（[.github/workflows/ci.yml](../../../.github/workflows/ci.yml)）とは分離した形で、GitHub Actions によるデスクトップリリースビルド（`.app` 等の成果物生成）ワークフローを整備する。
  - [.github/workflows/ci.yml](../../../.github/workflows/ci.yml) の変更検出では、`src-tauri/*` のみを変更した `main` push で Web 本番ブランチ（`prod`）への自動 push が走らないよう対象外へ追加する。
- **ストア層の切り替え・テスト整備**
  - **起動順序とストア生成の集約**: [src/main.tsx](../../../src/main.tsx) での `render()` 前に非同期ブートストラップで設定 JSON（および認証情報 JSON）をハイドレートしてからマウントし、`SnapshotStore` / `ImageStore` の生成を一箇所のファクトリに集約して各ストア・リポジトリへ注入する（`workspacesStore` やリポジトリクラスのデフォルト `IndexedDb*Store` 生成へフォールバックさせない）。
  - Tauri 実行時のみローカルファイル実装のストアを選択し、Web ブラウザ実行時は従来の IndexedDB 実装（`IndexedDbSnapshotStore` / `IndexedDbImageStore`）および `localStorage` を維持する。
  - Tauri 環境モックを用いた単体テストで、読み込み・保存・削除・ファイル名サニタイズ・アトミック書き込みエラー時のハンドリング・設定ハイドレートを検証する。

## 完了条件

- `src-tauri/` 構成およびローカル永続化コマンド・最小権限 Capabilities・アイコン一式が整備され、`cargo test --offline --manifest-path src-tauri/Cargo.toml` が警告・エラーなしでパスすること。
- Tauri 実行時のローカル永続化・外部リンク起動・エクスポート保存・環境別免責文言・ライセンス表示ビューが実装され、モックを用いた単体テストで検証されていること。
- Web 版のビルド・初期バンドル・既存機能が維持されていること。
- `npm run format:check`, `npm run lint`, `npm test`, `npm run build` および `--project=blink` E2E がパスすること。
- GitHub Actions でデスクトップリリースビルドが実行できる構成になっていること。
- Tauri CLI を用いる実機確認（`tauri dev` / `tauri build` によるオフライン起動・再起動後の保持・外部リンク起動・エクスポート保存）は、CLI を導入する [02_tauri_cli_and_verification.md](./02_tauri_cli_and_verification.md) で実施する。
