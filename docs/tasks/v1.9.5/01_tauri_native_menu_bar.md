# Task 01: Tauri デスクトップ版の OS メニューバー基盤連携

## 目的

Tauri デスクトップ実行時に、WebView 内の既存メニュー（右上メニュー等）を丸ごと移動するのではなく、単発の主要操作を OS 標準メニューバーから呼び出せる基盤を構築する。あわせて、後続タスク（メニュー経由 `Import...`・ズーム制御・表示フォント変更）の共通導線として利用できるイベント連携と安全ガードを整備する。

## 不変条件

- Web ビルド（`dist/assets/*.js`）に `@tauri-apps/api` や Tauri メニュー関連の禁止トークン・購読処理を混入させない（`npm run check:web-bundle` がパスする）。
- OS メニューのラベルは `PredefinedMenuItem` を含め英語固定とし、OS 言語による自動翻訳を避ける（`None` を渡さない）。
- OS 標準メニューのショートカット（`Cut` / `Copy` / `Paste` / `Select All` / `Undo` / `Redo` / `Window` / `Quit` 等）を破壊せず、アプリ固有項目には accelerator を割り当てない。
- `src/App.tsx` へ独立したイベント購読・アクション振り分けロジックを直書きせず、`src/hooks/useTauriMenuActions.ts` と `if (import.meta.env.VITE_TAURI === 'true')` ブロック内の配線に留める。cleanup 時に必ず unlisten する。
- 状態同期の二重管理を避け、メニューの有効/無効状態と JS 状態の常時双方向同期は行わず、安全ガードは JS 側ハンドラに集約する。

## 非対象・決定済みトレードオフ

- `File` メニューの `Import...`（Tauri ファイル選択ダイアログ + Rust 読み込みコマンド）は状態軸が異なるため、[02_tauri_menu_import.md](./02_tauri_menu_import.md) に分離する。
- `View` メニューの新設（ズーム制御・フルスクリーン切り替え）は [03_tauri_view_menu_and_zoom.md](./03_tauri_view_menu_and_zoom.md) で、表示フォント設定は [04_tauri_custom_display_font_foundation.md](./04_tauri_custom_display_font_foundation.md) / [06_tauri_custom_display_font_modal.md](./06_tauri_custom_display_font_modal.md) で扱う。
- 状態依存が強い項目やアプリ内 UI で十分な項目（`New Card` / `Sync Now` / `Keyboard Shortcuts`）は OS メニューに含めない。
- macOS App メニューの `About fragmenta` は既存 `AboutModal` を表示するカスタム `MenuItem` とし、`PredefinedMenuItem::about` は使用しない。
- 単一ウィンドウ前提のため、Rust 側からのイベント配信は `tauri::Emitter::emit` を用い、`emit_to` による送信先ウィンドウの限定は行わない。
- Web 版の UI・操作経路、および右上メニュー（`src/components/layout/TopActionBar.tsx`）内の切り替え UI（Grid/List・Theme・Locale・Accent Color）は変更しない。

## 要件・仕様

- **1. Rust 側メニューバー構築（`src-tauri/src/menu.rs` 新設・`src-tauri/src/lib.rs` 更新）**
  - `src-tauri/src/menu.rs` でアプリ固有メニューバーを構築し、`src-tauri/src/lib.rs` の `.setup()` で登録する。
  - `PredefinedMenuItem` にはセパレーター以外で必ず英語ラベルを明示的に渡す。
  - メニュー構成（Task 01 時点）:
    - **macOS App メニュー (`fragmenta`)**: `About fragmenta`（カスタム `MenuItem`） / セパレーター / `Services` / セパレーター / `Hide` / `Hide Others` / `Show All` / セパレーター / `Quit`
    - **`File`**: `Manage Workspaces...` / セパレーター / `Export...` / `Export All Workspaces...` / （Windows・Linux のみ）セパレーター / `Quit`
    - **`Edit`**: `Undo` / `Redo` / セパレーター / `Cut` / `Copy` / `Paste` / `Select All`
    - **`Window`**: `Minimize` / `Maximize` / `Close Window`（`Maximize` は macOS 実機検証時に表示・動作を確認する）
    - **`Help`**（Windows・Linux のみ）: `About fragmenta`（カスタム `MenuItem`）
  - クリック時は `app.on_menu_event` + `tauri::Emitter::emit` で WebView へイベント通知する（イベント名: `fragmenta://menu-action`、ペイロード: アクション ID 文字列）。
  - macOS 実機検証で `Cmd+A` / `Cmd+Z` が「入力欄内の標準動作」と「一覧画面での Fragmenta 動作（カード全選択 / トースト Undo）」の双方で成立するか確認する。競合が判明した場合は、実装前にカスタム `MenuItem` への差し替え方針（アクション ID・入力欄フォーカス時の標準動作実行方法・マトリクス行・不変条件 3 の例外・テスト方針）を本仕様書へ追記する。

- **2. 最小イベント購読ラッパー（`src/storage/runtime.ts`）**
  - `@tauri-apps/api` を依存追加せず、`window.__TAURI_INTERNALS__` を用いた `listenTauriEvent` を `src/storage/runtime.ts` に追加する。
  - `listenTauriEvent` は同期の解除関数 `() => void` を返す。非同期登録（`transformCallback` + `invoke('plugin:event|listen', ...)`）の完了前に解除関数が呼ばれた場合も、登録完了後に自動で unlisten および `unregisterCallback` を実行し、リスナー・コールバックのリークを防ぐ。
  - `window.__TAURI_INTERNALS__` に `invoke` / `transformCallback` が揃っていない場合は例外を投げず no-op の解除関数を返す。また `invoke('plugin:event|listen', ...)` が reject した場合は unhandled rejection を防ぎ、登録済みコールバックを `unregisterCallback` で解放する。

- **3. メニューアクション購読・安全ガード・排他制御**
  - `src/hooks/useTauriMenuActions.ts` を新設し、`src/hooks/index.ts` からは再エクスポートせず、Tauri 専用フックとして境界を明確化する。
  - `import.meta.env.VITE_TAURI === 'true'` ブロック内（`src/App.tsx` から配線）でのみ有効化し、cleanup 時に必ず unlisten する。
  - 共通抑止条件（起動中 / タイムアウト / 他モーダル・確認ダイアログ表示中）は、`isStartupLoading()` / `isStartupTimedOut()` / `isOverlayOpen()` に加えて `defaultModalStack.size() > 0` で判定し、`isConfirmingDiscard` / `pendingDeleteCursorNote` / `SettingsConflictDialog` 等の確認ダイアログ表示中も確実に取りこぼさず抑止する。
  - プルダウンを経由しない直接導線でも未同期変更を安全に扱えるよう、通常の `Manage Workspaces` 導線（サイドバーおよび OS メニュー `manage-workspaces`）を開く共通処理側に `hasPendingChanges()` 時の確認ダイアログ（`setPendingWorkspaceMenuAction`）を組み込む。認証切れ・Read-only・起動タイムアウト時の復旧導線である `openStorageOrAuthSettings` には適用しない。
  - エクスポート処理中状態（単体・全件の排他制御を含む）を `src/stores/dataTransferStore.ts` へ集約し、OS メニューとアプリ内 UI（`TopActionBar.tsx` / `WorkspaceModal.tsx`）で共有する。ストア側ではエラーを握りつぶさず再 throw して `WorkspaceModal.tsx` の既存 `formError` 表示を維持し、OS メニュー経由でエクスポートが失敗した場合は `useTauriMenuActions.ts` 側で `catch` して unhandled rejection を防ぎ、`showToast`（`error`）でユーザーへ通知する。

- **4. バンドル隔離チェック（`scripts/checkWebBundle.ts`）**
  - `FORBIDDEN_WEB_BUNDLE_TOKENS` にメニュー・イベント関連トークン（`fragmenta://menu-action` / `plugin:event|listen` 等）を追加し、Web ビルドへの購読処理混入を `npm run check:web-bundle` で検知できるようにする。

- **アクション・安全ガードマトリクス**

| アクション ID / メニュー項目                         | 共通抑止条件（起動中 / タイムアウト / 他モーダル・確認ダイアログ表示中） | 個別ガード条件                                        | 期待挙動                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `about` (`About fragmenta`)                          | 抑止（no-op）                                                            | なし                                                  | 既存 `AboutModal` を開く                                                            |
| `manage-workspaces` (`Manage Workspaces...`)         | 抑止（no-op）                                                            | `!canManageWorkspaces` で抑止                         | `hasPendingChanges()` なら確認ダイアログ経由、それ以外は `WorkspaceModal` を開く    |
| `export` (`Export...`)                               | 抑止（no-op）                                                            | `isReadOnly` / カード 0 件 / エクスポート処理中で抑止 | 既存エクスポート処理を呼び出す（失敗時は `showToast` でエラー通知）                 |
| `export-all-workspaces` (`Export All Workspaces...`) | 抑止（no-op）                                                            | `!canManageWorkspaces` / エクスポート処理中で抑止     | 既存全ワークスペースエクスポート処理を呼び出す（失敗時は `showToast` でエラー通知） |
| 未知のアクション ID                                  | —                                                                        | —                                                     | no-op（例外を出さない）                                                             |
| Web ビルド（`VITE_TAURI !== 'true'`）                | —                                                                        | —                                                     | イベント購読が実行されず、バンドルへ混入しない                                      |

- **5. 単体テスト・E2E モック拡張**
  - Rust 側（`src-tauri/src/menu.rs`）: アクション ID 定義・変換の単体テスト。
  - フロントエンド側（`src/storage/runtime.test.ts`）: `listenTauriEvent` の購読・通知・unlisten・非同期登録完了前の途中 cleanup・登録失敗時の `unregisterCallback` 解放と unhandled rejection 防止・非 Tauri 環境および部分モック環境時挙動のテスト。
  - フロントエンド側（`src/stores/dataTransferStore.test.ts`）: 単体・全件エクスポート処理中状態の共有と排他制御のテスト。
  - フロントエンド側（`src/hooks/useTauriMenuActions.test.ts`）: 上記マトリクスの全アクション・全ガード条件（`defaultModalStack` による確認ダイアログ抑止・エクスポート失敗時通知を含む）・cleanup の `createRoot` + `flush()` 単体テスト。
  - E2E モック（`e2e/tauriMock.ts` / `e2e/tauri-smoke.spec.ts`）: `window.__TAURI_INTERNALS__` のモックに `transformCallback` / `unregisterCallback` および `plugin:event|listen` / `plugin:event|unlisten` を追加し、後続タスク（Task 02 等）でも再利用できる最小イベント配信口（例: `emitEvent(event, payload)`）を整備する。`e2e/tauri-smoke.spec.ts` では起動時にイベント購読で未モック例外が出ないことに加え、最小結合確認として `fragmenta://menu-action` の `about` 受信で `AboutModal` が開くことを検証する。

## 完了条件

- Tauri デスクトップ版で英語固定の OS 標準メニューおよびアプリ固有メニュー（`About fragmenta` / `Manage Workspaces...` / `Export...` / `Export All Workspaces...`）が表示され、標準ショートカットが従来通り動作すること。
- macOS 実機で入力欄内・一覧画面それぞれの `Cmd+A` / `Cmd+Z` の挙動を確認し、競合する場合は対処されていること。
- 無効状態（起動中・他モーダル表示中・Read-only・未同期変更あり等）では安全に抑止・確認ダイアログ経由となること。
- 完了報告時に、要件・マトリクス行と実装箇所・テストケースの対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run check:tauri-bundle` および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/App.tsx` および `src/hooks/` の結合面を変更するため、`npm run build` 後に `npx playwright test e2e/tauri-smoke.spec.ts e2e/bulk-and-workspaces.spec.ts --project=blink` がパスすること。
