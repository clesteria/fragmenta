# Fragmenta Project Rules

## 設計・実装判断の方針

- 設計・タスク分割・実装順序の判断では、目先の着手しやすさ・差分行数・短期のリリース速度より、全体の整合性・依存の向き・規約との一貫性を優先する。
- 保存基盤・データ構造・共通 UI 規約などの土台と、それらに依存する機能がともに挙がっている場合は、原則として土台 → 機能の順で整理する。
- 「後から移行や修正が数行で済む」「仕様が先に固まっている方から出す方が早い」という理由だけで、仮の状態や構造的に逆順の進行を推奨しない。

## アーキテクチャ・レイヤ分離

- `src/domain/`, `src/repositories/`, `src/byos/`, `src/storage/` は UI ランタイム（SolidJS）に依存しない純粋な TypeScript 層として維持する。`solid-js` の API や UI コンポーネント・ストアをこれらのディレクトリから import しない。
- **概念命名の境界**: データモデル・永続化・ストア層（`src/types/`, `src/domain/`, `src/repositories/`, `src/storage/`, `src/stores/`, `src/hooks/`）では `Note` / `notes` を用い、UI コンポーネント層（`src/components/`）および画面上の表記では `Card` / `card` を用いる。
- **Web / Tauri プラットフォーム境界**:
  - 新しい Tauri 固有処理・副作用は `src/App.tsx` や汎用ストアへ直書きせず、`useTauri*` / `Tauri*Bridge` / `src/byos/platformPolicy.ts`（または既存の単一境界モジュール `src/storage/*` 等）に分離し、Web 側バレル（`index.ts` 等）から不要に再エクスポートしない。
  - バンドラの dead-code elimination（`check:web-bundle` / `check:tauri-bundle`）と Vitest の `vi.stubEnv('VITE_TAURI', 'true')` を維持するため、汎用 `isTauriPlatform()` ヘルパーやモジュールトップレベルの定数化（`const IS_TAURI = ...`）を行わず、禁止トークンを含む JSX 分岐は JS 側の `if (import.meta.env.VITE_TAURI === 'true')` ブロックで維持する。
- ドメインロジックや外部ストレージ実装を追加・変更した場合は、対応する単体テスト（`src/**/*.test.ts`）を整備する。
  - 単体テストは現行仕様および起こりうる誤爆の検証を対象とし、バージョン変更で廃止した旧仕様が動作しないことだけを確認するテストは原則残さない。

## UI ランタイム・SolidJS 実装規約

- **Props・JSX 規約**:
  - コンポーネントの `props` を関数先頭で分割代入しない（`props.*` で参照するか、`merge` / `omit` を使用する）。
  - JSX 属性は SolidJS 2.0 仕様に従う（`class` / `for` / `tabindex` / `datetime` / `stroke-width`、文字入力は `onInput`、ファイル・セレクト・チェックボックスは `onChange`、`aria-expanded` / `aria-pressed` / `aria-checked` / `aria-selected` / `aria-modal` 等の列挙属性は文字列 `'true'` / `'false'` を渡す、`style={{ ... }}` 内の CSS プロパティはハイフン区切りを基本とする）。
- **状態管理・リソース寿命（`src/stores/`, `src/hooks/`）**:
  - アプリケーション状態・副作用はコンポーネント外ストア（`src/stores/`）へ分離し、`createSignal` / `createMemo` / `createStore` で管理する。ストアの単体テストでは `createRoot` でリアクティブスコープを生成し、`createRoot` の外で setter を呼んで `flush()` を挟み、テスト終了時に `dispose` する。
  - `src/App.tsx` はストアとレイアウト・モーダル間の配線に留め、機能追加時に独立した状態・副作用・まとまったロジックを直接足して肥大化させず、最初から `src/stores/`・`src/hooks/`・`src/domain/` へ分離する。
  - `createEffect(compute, apply)` の 2 引数形式を使用し、タイマー・イベントリスナー・`ResizeObserver`・`IntersectionObserver`・`URL.createObjectURL` 等のリソースは必ず `apply` の戻り値 cleanup 関数または `onSettled` 戻り値 cleanup 関数・`onCleanup` で解放する。
  - 親から子コンポーネントの命令的ハンドルを扱う場合は `onHandleReady` コールバックで受け渡す。
- **細粒度更新と描画性能の維持**:
  - `<For>` は配列要素の参照一致で DOM を再利用するため、ソート・配分・集計のたびに新しいオブジェクト参照が作られるデータ列（`MasonryGrid` のカラム・カード、サイドバーのタグ一覧等）では、プリミティブなキー（`string` ID）配列で `<For>` を回し、実体は `Map` / `createMemo` から解決して不要な DOM 再生成を防ぐ。
  - `createStore` + `reconcile(next, 'id')(draft.*)` による UI 側の局所更新を維持しつつ、全件走査の検索・フィルタ・ファセット集計（`src/domain/` の純粋関数呼び出し）には Proxy の読み取りオーバーヘッドを避けるため生配列（`rawNotes` 等）または `snapshot` を渡す。
  - `eslint-plugin-solid/configs/v2` のエラー指摘を残さない（純粋 TS 層では `solid-js` および `@solidjs/*` の import を禁止する）。
- **UI セマンティクス・実装規約（HTML / ARIA / `data-*` / `class` / E2E テスト）**:
  - 意味（HTML/ARIA）・識別（`data-*`）・見た目（`class`）の責務分離およびテストでの意味ベース検証の規範については `docs/ui_semantics_conventions.md` に従う。

## 完全静的 SPA・セキュリティ前提

- 本アプリはバックエンドサーバーを持たない完全静的 SPA（`base: './'`）として動作する前提を崩さない。
- `VITE_*` 環境変数はビルド時にフロントエンドバンドルへ埋め込まれるため、API シークレット・アクセスキー・パスワード等の機密値をデフォルト値や環境変数仕様に含めない。
- Markdown 描画は `MarkdownRenderer.tsx`（生 HTML 無効・URL スキーム制限）を通し、`innerHTML` や `eval` を使用しない。

## 言語・ドキュメント

- 通常 UI（ボタン・見出し・ラベル等）および `aria-label` は英語（Sentence case）で統一し、免責事項・データストア注意事項・確認ダイアログ説明文・エラーメッセージなどの文章は日英切り替えに対応する。
- 日英切り替え対象の日本語文章内でも、UI 概念名（`Card`, `Workspace`, `Tag`, `Deck`, `Chain`, `BYOS` 等）は UI 表記に合わせて英語で統一する。
- コード内のコメント・JSDoc、および `docs/` 配下の設計書・タスク・バックログは日本語で統一する。
- コミットメッセージは Conventional Commits 形式の英語で記述する（詳細は `.agents/skills/git-commit/SKILL.md` を参照）。

## テスト実行環境

- `npx playwright test`（E2E / ベンチ等、`127.0.0.1` へ接続する Playwright 実行）および `cargo test --manifest-path src-tauri/Cargo.toml`（`src-tauri/src/oauth.rs` の `127.0.0.1` へのループバック接続テストを含む Rust 単体テスト）は標準 sandbox の loopback 制限（`connect EPERM` / `PermissionDenied`）で必ず失敗・タイムアウトするため、sandbox 内での事前試行を省略し、初回から `BypassSandbox: true` で実行する。
