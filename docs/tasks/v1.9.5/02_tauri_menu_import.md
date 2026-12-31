# Task 02: Tauri OS メニュー経由の Import ファイル読み込み経路

## 目的

[01_tauri_native_menu_bar.md](./01_tauri_native_menu_bar.md) で構築した OS メニューバーの `File` メニューに `Import...` を追加し、WKWebView 等でブロックされうる `<input type="file">.click()` を使わずに安全にインポートを実行できるようにする。

## 不変条件

- OS メニュー経由の `Import...` は Rust 単一コマンド内で `tauri_plugin_dialog` のファイル選択から検証・読み込みまでを完結させ、フロントエンドから任意ファイルパスを受け取る IPC コマンドを露出しない。
- 空パス・ディレクトリ・通常ファイル以外・サイズ上限超過（100 MiB 超）ファイルを安全に拒否する。
- Web 版の `<input type="file">` 経由のインポート処理・UI・バンドル（`npm run check:web-bundle`）に影響を与えない。
- 既存インポートパーサ（`handleSelectImportFile` 相当）および既存エラー表示経路（`dataTransferStore` の `importError` / `ImportConfirmModal` + `resolveLocalizedErrorMessage`）を再利用し、JSON / `.json.gz` 形式検証・エラー通知ロジックを二重実装しない。
- `src/App.tsx` へファイル読み込み・バリデーションロジックを直書きしない。

## 非対象・決定済みトレードオフ

- WebView 内ボタンからの既存 `<input type="file">` インポート経路は変更しない。
- 複数ファイル同時インポートやドラッグ＆ドロップ経由のインポート仕様変更は本タスクの対象外とする。
- `fs` プラグイン等の汎用ファイルシステム読み取り権限は capability に追加しない。
- 100 MiB を超える非圧縮 `.json` の OS メニュー経由インポートは、Base64 IPC 時のピークメモリ膨張を抑えるため対象外とする。
- フロントエンドで `plugin:dialog|open` を呼んでパスを Rust へ渡す分離構成は、任意パス読み込み IPC の露出を避けるため採用しない。

## 要件・仕様

- **1. Rust 側ファイル選択・読み込みコマンド（`src-tauri/src/import.rs` 新設・`src-tauri/src/lib.rs` 登録）**
  - 単一の Tauri コマンド（`import_pick_and_read_file`）で `tauri_plugin_dialog` の単一ファイル選択ダイアログを開き、選択されたファイルを検証・読み込み、生バイト列を Base64 エンコードした `Ok(Some({ fileName, dataBase64 }))` を返す（キャンセル時は `Ok(None)`）。`.json.gz` / `.gz` バイナリを扱うため、Rust 側で UTF-8 デコードは行わない。
  - ダイアログ設定は単一ファイル選択（`add_filter("Fragmenta Export", &["gz", "json"])`）とし、UI スレッドのデッドロック・ブロッキングを避けるため非同期コマンド上でコールバック／ブロッキングスレッド経由で実行する。
  - `FilePath::into_path()` 変換失敗・空パス・通常ファイル以外（ディレクトリ等）・サイズ上限超過・読み込み失敗を、`src-tauri/src/oauth.rs` と同様にエラーコード文字列（`IMPORT_INVALID_PATH` / `IMPORT_NOT_REGULAR_FILE` / `IMPORT_FILE_TOO_LARGE` / `IMPORT_READ_FAILED`）として返す。
  - サイズ上限は `MAX_IMPORT_FILE_BYTES = 100 * 1024 * 1024`（100 MiB、`src/domain/importData.ts` の `MAX_IMPORT_GZ_COMPRESSED_BYTES` と統一）とする。
  - TOCTOU 対策として、`File::open` → `file.metadata()` での `is_file()`・サイズ検査に加えて、`Read::take(MAX_IMPORT_FILE_BYTES + 1)` で読み込みバイト数自体に上限をかける。
  - `fileName` は選択パスのファイル名部分を使用し、取得できない場合は既定ファイル名（または空文字）へフォールバックする。
  - ダイアログ呼び出しと切り離した内部ヘルパー（`read_import_file_from_path` 等）を設け、単体テスト可能にする。

- **2. `File` メニュー項目追加（`src-tauri/src/menu.rs`）**
  - `File` メニューの `Manage Workspaces...`（セパレーター後）、`Export...` の前に `Import...`（アクション ID: `import`）を追加する。

- **3. フロントエンド側連携（`src/storage/fileImport.ts` 新設・`src/stores/dataTransferStore.ts`・`src/hooks/useTauriMenuActions.ts`）**
  - `src/storage/fileImport.ts` に `import_pick_and_read_file` を呼び出すヘルパーを分離する（`src/storage/fileExport.ts` と対称。フロントエンドから `plugin:dialog|open` は呼ばない）。戻り値の型を検証し、キャンセル時（`null`）は `null` を返す。また reject されたエラーコード（`IMPORT_INVALID_PATH` / `IMPORT_NOT_REGULAR_FILE` / `IMPORT_FILE_TOO_LARGE` / `IMPORT_READ_FAILED`）は `createLocalizedError` で種別ごとの日英メッセージへ変換して再 throw し、未知のエラーコード・その他例外は既定のフォールバックへ委ねる。
  - 取得した `{ fileName, dataBase64 }` を `base64ToUint8Array` で復元して `File` オブジェクト（`fileName` を保持し、`handleSelectImportFile` の `.gz` 判定に正しく対応させる）を構築し、既存の `handleSelectImportFile` へ渡す。
  - `src/hooks/useTauriMenuActions.ts` では `import` アクション受信時に、`isStartupLoading` / `isStartupTimedOut` / 他モーダル・確認ダイアログ表示中（`isOverlayOpen()` および `defaultModalStack.size() > 0`） / `isReadOnly` / `isImporting` に加えて、ダイアログ表示〜Rust 読み込み中の再入（in-flight フラグ）を抑止する。
  - コマンド実行でエラーが発生した場合は、`dataTransferStore` に追加する公開口（例: `reportImportError`）経由で `resolveLocalizedErrorMessage` を適用し、既存の `importError`（`ImportConfirmModal`）へ合流させる。
  - Web ビルドへの混入を自動検出できるよう、`scripts/checkWebBundle.ts` の `FORBIDDEN_WEB_BUNDLE_TOKENS` に `import_pick_and_read_file` を追加する。

- **入力・状態マトリクス**

| 条件                                                                                    | 期待挙動                                                                                                                         |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 起動中 / タイムアウト / 他モーダル・確認ダイアログ表示中 / `isReadOnly` / `isImporting` | 抑止（no-op、ダイアログを開かない）                                                                                              |
| OS ダイアログ表示中 / Rust 読み込み中の再入                                             | 抑止（no-op、二重起動しない）                                                                                                    |
| ファイル選択ダイアログでキャンセル                                                      | no-op（エラー通知を出さない）                                                                                                    |
| 有効な `.json.gz` / `.gz`（バイナリ）または `.json` を選択                              | Base64 復元・`File` 構築後に `handleSelectImportFile` を実行                                                                     |
| 空パス / 通常ファイル以外 / サイズ上限超過 / 読み込み失敗                               | Rust コマンドがエラーコード文字列を返し、`fileImport.ts` で `LocalizedError` へ変換後に `reportImportError` 経由で既存エラー表示 |
| Web ビルド（`VITE_TAURI !== 'true'`）                                                   | Tauri ダイアログ・読み込み経路が混入しない（`check:web-bundle` で検出）                                                          |

- **4. 単体テスト**
  - Rust 側（`src-tauri/src/import.rs`）: 空パス・存在しないパス・ディレクトリ・サイズ上限超過・正常 `.json` およびバイナリ（`.json.gz`）ファイル読み込み（対応するエラーコード、`fileName` / Base64 出力）の単体テスト。
  - フロントエンド側（`src/storage/fileImport.test.ts`）: 戻り値型検証・キャンセル時 `null`・異常戻り値拒否・各エラーコードの `LocalizedError` 変換および未知エラー時のフォールバック検証の単体テスト。
  - フロントエンド側（`src/stores/dataTransferStore.test.ts`）: `reportImportError` による `importError` 設定および `resolveLocalizedErrorMessage` 解決の単体テスト。
  - フロントエンド側（`src/hooks/useTauriMenuActions.test.ts`）: `import` アクションの全ガード条件・再入抑止・キャンセル・`.json.gz` / `.json` 読み込み成功・失敗時の `reportImportError` 連携テスト。

## 完了条件

- Tauri デスクトップ版の `File -> Import...` からダイアログ経由でインポートが実行でき、既存パーサの検証・エラー通知がそのまま機能すること。
- キャンセル時・異常ファイル時・ガード該当時に安全に振る舞うこと。
- 完了報告時に、要件・マトリクス行と実装箇所・テストケースの対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run check:tauri-bundle` および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/hooks/` / `src/App.tsx` の結合面を変更するため、`npm run build` 後に `npx playwright test e2e/tauri-smoke.spec.ts --project=blink` がパスすること。
