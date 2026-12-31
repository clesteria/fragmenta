# Task 02: Tauri 版でのコンテンツ拡大縮小（ズーム）対応

## 目的

Tauri 2 デスクトップ版ではブラウザ標準のズーム UI が利用できないため、キーボードショートカットおよび OS メニューバー操作から画面表示倍率を調整できる手段を追加する。

## 要件・仕様

- **前提・導線**
  - [01_tauri_native_menu_bar.md](./01_tauri_native_menu_bar.md) で構築した OS メニューバーに `View` メニューを新設する（`Edit` と `Window` の間に配置）。
  - `View` メニュー項目（英語固定）: `Zoom In` / `Zoom Out` / `Actual Size`（拡大・縮小・リセット）。
  - メニュークリック時は Task 01 と同じ `fragmenta://menu-action` イベントで WebView へ通知する。
- **ズーム実装方式とアーキテクチャ**
  - ズーム倍率は Tauri 2 標準 API の `WebviewWindow::set_zoom(scale_factor)` を Rust コマンド（例: `window_set_zoom`）経由で呼び出して適用する。CSS `zoom` や `transform` は使わず、既存の Masonry レイアウト・`position: fixed` 要素・モーダル座標への悪影響を避ける。
  - ズーム倍率の状態管理・計算・範囲クランプ・Rust コマンド呼び出しはフロントエンド側の専用フック／モジュール（例: `src/hooks/useTauriZoom.ts` + 純粋ロジックを `src/domain/` へ分離）で一元化し、キーボードショートカット経由と OS メニュー経由のロジックを共通化する。
  - `src-tauri/src/storage.rs` の設定ファイルは `src/storage/kvStore.ts` が管理するため、ズーム倍率を永続化する場合は Rust 側からの直接ファイル編集を避け、`kvStore`（`v1.9.3` で整理済みの新 `settings.json` / `state.json` 構成）経由で保存・復元する。
- **ズーム倍率の仕様と永続化**
  - 倍率は 10% 等間隔で `50%〜200%`（`0.5`〜`2.0`、ステップ `0.1`、初期値 `1.0`）とする。
  - 倍率変更時のトースト等の通知フィードバックは行わない（画面の拡大縮小のみ）。
  - `View` メニュー内に現在倍率を読み取り専用で表示する（disabled な `Zoom: 100%` 項目、JS → Rust の単方向コマンドで `MenuItem::set_text` を更新）。OS 標準メニューバーの制約上、メニュー項目内での数値直接入力は行わない。
  - ズーム倍率は `src/storage/kvStore.ts`（`v1.9.3` で確定した保存先）へ端末ローカル保存し、次回起動時（`hydrateKvStore()` 完了後）に自動復元する。
- **キーボードショートカットの扱い**
  - `View` メニュー項目に accelerator を付与する: `Zoom In`（`CmdOrCtrl+=`） / `Zoom Out`（`CmdOrCtrl+-`） / `Actual Size`（`CmdOrCtrl+0`）。
  - 既存の `src/hooks/shortcutDefinitions.ts`（`MOD_ALLOWED_KEYS` は `a` / `s` / `d` / `z` のみ）とは競合しない。
  - ブラウザ標準ズームと同様に、テキスト入力欄フォーカス中やモーダル表示中でも機能するよう、一覧画面専用の `useGlobalShortcuts` ではなく Tauri ズーム専用の `keydown` リスナーを併用する（IME 変換中 `e.isComposing` のみ除外）。
  - WebView 側 `keydown` は、OS メニューの accelerator に一致しない入力（JIS 配列の `Shift + ;` 等およびテンキー `NumpadAdd` / `NumpadSubtract` / `Numpad0`）のみを補完し、二重発火を防ぐ。
- **Web 版との境界**
  - `import.meta.env.VITE_TAURI === 'true'` 時のみ有効化し、Web 版のキーボードショートカットやブラウザ標準ズームの挙動・初期バンドルに影響させない。
- **テスト**
  - ズーム倍率計算・クランプ・キー判定の純粋ロジックに単体テスト（`src/**/*.test.ts`）を追加する。
  - Rust 側の `window_set_zoom` バリデーション（有限数・上下限チェック）および `menu.rs` の `View` アクション ID・倍率表示テキスト生成に単体テストを追加する。

## 完了条件

- Tauri デスクトップ版で拡大・縮小・リセットがキーボードショートカット（入力欄フォーカス中・モーダル表示中含む）および OS メニューバー（`View`）から動作すること。
- Web 版の表示・バンドルおよびキーボード操作に影響がないこと。
- `npm run format:check`、`npm test`、`npm run build`、および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/App.tsx` および `src/hooks/` の結合面を変更するため、`npm run build` 後に影響範囲の `--project=blink` E2E がパスすること。
