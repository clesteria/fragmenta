# Task 01: Tauri デスクトップ版の OS メニューバー連携

## 目的

Tauri デスクトップ実行時に、WebView 内の既存メニュー（右上メニュー等）を丸ごと移動するのではなく、単発の主要操作を OS 標準メニューバーからも呼び出せるようにする。また、後続のズーム制御（Task 02）および表示フォント変更（Task 03）の共通導線として利用する。

## 要件・仕様

- **標準メニューの維持と表記・ロケール方針**
  - `src-tauri/src/menu.rs`（新設）でアプリ固有のメニューバーを構築し、`src-tauri/src/lib.rs` の `.setup()` で登録する。
  - `AGENTS.md` および `docs/design_spec.md` の通常 UI 英語統一ルールに従い、OS メニューのラベルは標準項目・カスタム項目ともに英語固定（Sentence case / OS 慣例に沿う標準項目名）とする。`PredefinedMenuItem` は引数に `None` を渡すと OS 言語に自動翻訳されるため、セパレーター以外の標準項目には明示的に英語文字列を渡す。
  - `PredefinedMenuItem` による標準メニュー（`Quit` / `Hide` / `Hide Others` / `Show All` / `Services` / `Cut` / `Copy` / `Paste` / `Select All` / `Undo` / `Redo` / `Window` 等）は維持し、OS 標準ショートカットを壊さない。
  - アプリ固有項目にはショートカットキー（accelerator）を割り当てない。
  - `Cmd+A` / `Cmd+Z` は、macOS 実機検証で「入力欄内の標準動作」と「一覧画面での Fragmenta 動作（カード全選択 / トースト Undo）」の両方が成立するか確認する。OS メニューが一覧画面側のキー入力を奪う場合は、`Select All` / `Undo` のみカスタム `MenuItem` 等へ切り替えて入力欄フォーカス有無で振り分ける。
- **メニュー構成（Task 01）**
  - **macOS App メニュー (`fragmenta`)**:
    - `About fragmenta`（カスタム `MenuItem` → 既存 `AboutModal` を表示。`PredefinedMenuItem::about` は使用しない）
    - セパレーター / `Services` / セパレーター / `Hide` / `Hide Others` / `Show All` / セパレーター / `Quit`
  - **`File`**:
    - `Manage Workspaces...`
    - セパレーター
    - `Import...` / `Export...` / `Export All Workspaces...`
    - （Windows / Linux のみ）セパレーター / `Quit`
  - **`Edit`**: 標準項目（`Undo` / `Redo` / セパレーター / `Cut` / `Copy` / `Paste` / `Select All`）
  - **`Window`**: 標準項目（`Minimize` / `Maximize` / `Close Window`）
  - **`Help`**（Windows / Linux のみ）: `About fragmenta`（カスタム `MenuItem` → 既存 `AboutModal` を表示）
  - 状態依存が強い項目やアプリ内で十分な項目（`New Card` / `Sync Now` / `Keyboard Shortcuts`）は含めない。
  - `View` メニューは Task 01 では作成せず、Task 02（ズーム）で追加する。
- **イベント連携とファイル配置**
  - メニュー項目クリック時は Rust 側（`app.on_menu_event` + `tauri::Emitter::emit`）から WebView へイベント通知（イベント名: `fragmenta://menu-action`、ペイロード: アクション ID 文字列）し、フロントエンド側の既存ハンドラを呼び出す構成とする。
  - Web 版初期バンドルへ `@tauri-apps/api` を混入させない既存方針（`src/storage/runtime.ts`）を維持し、`window.__TAURI_INTERNALS__` を用いた最小のイベント購読ラッパー `listenTauriEvent` を `src/storage/runtime.ts` に追加する。
  - フロントエンド側の購読とアクション振り分けは `src/hooks/useTauriMenuActions.ts`（新設）へ分離し、`import.meta.env.VITE_TAURI === 'true'` のときのみ有効化する。`src/App.tsx` からは既存ハンドラと状態アクセサを渡す配線に留める。cleanup 時に必ず unlisten する。
- **Import アクションの Tauri 実行経路**
  - OS メニューイベントは WebView 内の DOM ユーザー操作起点にならないため、`<input type="file">.click()` は WKWebView 等でブロックされる可能性がある。
  - Tauri 実行時のメニュー経由 `Import...` は `plugin:dialog|open`（既に `capabilities/default.json` で許可済み）でファイルを選択し、Rust 側読み込みコマンド（パスの空チェック・ファイルサイズ上限付き）経由で既存インポートパーサ（`handleSelectImportFile` 相当）へ渡す構成とする。
- **状態同期の割り切りと JS 側ガード条件**
  - メニュー項目の有効・無効状態を JS 側の状態（Read-only・認証・同期中等）と常時双方向同期することは避け、実行可否の判定は JS 側ハンドラに委ねる。
  - JS 側では以下の安全ガードを適用する（既存の `TopActionBar.tsx` / `SidebarWorkspaceSection.tsx` / `App.tsx` の条件と揃える）。
    - 起動読み込み中（`isStartupLoading`）・起動タイムアウト表示中（`isStartupTimedOut`）は全アプリ固有アクションを抑止する。
    - 他のモーダル・確認ダイアログ・移行ダイアログが開いている状態では、モーダル起動系やデータ操作系アクションを抑止する（多重表示・編集中データ破壊の防止）。
    - `Manage Workspaces...` はワークスペース管理不可時（`!canManageWorkspaces`）に抑止する。また、プルダウンを経由しない直接導線（OS メニュー・将来のゲームパッド等）でも未同期変更を安全に扱えるよう、`WorkspaceModal` を開く共通処理側に `hasPendingChanges()` 時の確認ダイアログ（`setPendingWorkspaceMenuAction`）を組み込む。
    - `Import...` / `Export...` は Read-only 時に抑止する。
    - `Export...` はカード 0 件時およびエクスポート処理中に抑止する。
    - `Export All Workspaces...` はワークスペース管理不可時（`!canManageWorkspaces`）に抑止する。
    - `Import...` はインポート処理中（`isImporting`）に抑止する。
- **Web 版との境界**
  - Web 版の UI・操作経路、および右上メニュー（`src/components/layout/TopActionBar.tsx`）内の切り替え UI（Grid/List・Theme・Locale・Accent Color）はそのまま維持する。
  - `VITE_TAURI !== 'true'` の Web ビルドではイベント購読が実行されず、バンドルサイズ・動作に影響しないこと。
- **テスト**
  - Rust 側（`src-tauri/src/menu.rs` のアクション ID 定義・変換、および Import 読み込みコマンドのバリデーション）に単体テストを追加する。
  - フロントエンド側（`src/storage/runtime.ts` の `listenTauriEvent`、および `src/hooks/useTauriMenuActions.ts` のアクション振り分け・ガード条件）に単体テストを追加する。

## 完了条件

- Tauri デスクトップ版で OS 標準メニュー（英語固定）および追加したアプリ固有メニューが表示され、標準ショートカットが従来通り動作すること。
- macOS 実機で入力欄内・一覧画面それぞれの `Cmd+A` / `Cmd+Z` の挙動を確認し、競合する場合は対処されていること。
- 追加したメニュー項目から対応する JS 側アクションが呼び出され、無効状態（Read-only・モーダル表示中・未同期変更あり等）では安全に抑止・確認ダイアログ経由となること。
- Web 版の UI・動作および右上メニューの構成に影響がないこと。
- `npm run format:check`、`npm test`、`npm run build`、および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/App.tsx` および `src/hooks/` の結合面を変更するため、`npm run build` 後に影響範囲の `--project=blink` E2E がパスすること。
