# Task 03: Tauri 版の View メニュー新設（拡大縮小・フルスクリーン）

## 目的

Tauri 2 デスクトップ版ではブラウザ標準のズーム UI が利用できないため、OS メニューバーに `View` メニューを新設し、キーボードショートカットおよび `View` メニューから画面表示倍率を `50%〜200%` の範囲で調整・保存・復元できる手段を追加する。あわせて macOS では `View` メニューにフルスクリーン切り替え（`PredefinedMenuItem::fullscreen`）を配置し、メニューからフルスクリーン化できるようにする。

## 不変条件

- CSS `zoom` や `transform` を使用せず、Tauri 2 標準 API の `WebviewWindow::set_zoom(scale_factor)` を使用して Masonry レイアウト・`position: fixed` 要素・モーダル座標への悪影響を避ける。
- ズーム倍率の保存・復元は Rust 側のファイル直接編集ではなく `src/storage/kvStore.ts` 経由で行い、`v1.9.3` で確定した `settings.json` / `state.json` 構成と整合させる。
- ズーム倍率は有限数かつ `0.5`〜`2.0`（10% 刻み）に必ずクランプし、不正値・非有限値を適用・保存しない。
- `import.meta.env.VITE_TAURI === 'true'` 時のみ有効化し、Web 版のキーボードショートカット・ブラウザ標準ズーム・初期バンドル（`npm run check:web-bundle`）に影響させない。

## 非対象・決定済みトレードオフ

- 倍率変更時のトースト等の通知フィードバックは行わない（画面の拡大縮小と `View` メニュー内の読み取り専用表示のみ）。
- OS 標準メニューバーの制約上、メニュー項目内での数値直接入力は行わない。
- 既存の `src/hooks/shortcutDefinitions.ts`（`MOD_ALLOWED_KEYS` は `a` / `s` / `d` / `z` のみ）にはズームキーを追加せず、入力欄フォーカス中やモーダル表示中でも機能させるため Tauri ズーム専用の `keydown` リスナーを併用する。
- BYOS 同期対象には含めない（端末ディスプレイ環境依存の設定のため）。
- 起動時のズーム適用は `src/main.tsx`（`mountApp()` 前）ではなく `useTauriZoom` 内に集約する（`window_set_zoom` は非同期 IPC のため `mountApp()` 前に完了保証できず、`hydrateKvStore()` 完了後のマウント順序は既に成立しているため）。
- `View` メニューに `Reload`（`Cmd+R`）および `Force Reload`（`Cmd+Shift+R`）は追加しない（Tauri デスクトップ版はローカルバンドル配信のため `Force Reload` は効果がなく、`Reload` は編集中の未保存入力や未同期変更を無ガードで破棄する誤爆リスクがあるため）。
- Windows / Linux の `View` メニューにはフルスクリーン切り替え項目を配置しない（`PredefinedMenuItem::fullscreen` は macOS 専用で非 macOS では no-op になるため、`#[cfg(target_os = "macos")]` のみに限定する）。

## 要件・仕様

- **1. Rust 側 `View` メニュー・ズームコマンド（`src-tauri/src/menu.rs`・`src-tauri/src/lib.rs`）**
  - `Edit` と `Window` の間に `View` メニューを新設する（英語固定）。
  - 項目:
    - 現在倍率表示（disabled な `Zoom: 100%` 項目、`menu_id_to_action` の対象外。JS → Rust 単方向コマンドで `MenuItem::set_text` 更新。表示文字列生成は Rust 側 `menu.rs` に一本化する）
    - セパレーター
    - `Zoom In`（ID: `zoom-in`、accelerator: `CmdOrCtrl+=`）
    - `Zoom Out`（ID: `zoom-out`、accelerator: `CmdOrCtrl+-`）
    - `Actual Size`（ID: `zoom-reset`、accelerator: `CmdOrCtrl+0`）
    - （`#[cfg(target_os = "macos")]` のみ）セパレーター
    - （`#[cfg(target_os = "macos")]` のみ）`Enter Full Screen`（`PredefinedMenuItem::fullscreen(app, Some("Enter Full Screen"))`、macOS 標準のフルスクリーン切り替え・ショートカットをそのまま使用）
  - メニュークリック時は Task 01 と同じ `fragmenta://menu-action` イベントで WebView へ通知する。
  - `window_set_zoom(scale_factor)` コマンド（JS 側 invoke 引数キー: `scaleFactor`）を追加し、有限数・`0.5..=2.0` のバリデーション後に `WebviewWindow::set_zoom` とメニュー表示テキスト更新を行う。

- **2. 純粋ロジック（`src/domain/` 新設モジュール）**
  - ズーム倍率の定数（最小 `0.5` / 最大 `2.0` / ステップ `0.1` / 初期値 `1.0`）、クランプ・`0.1` 刻み丸め・拡大/縮小/リセット計算・保存文字列パースを純粋関数として切り出す（`solid-js` 非依存）。保存文字列パースでは空文字・空白のみの文字列を `Number('') === 0` の誤解釈を防ぐため先に除外し、初期値 `1.0` を返す。
  - WebView 側 `keydown` 補完対象キー判定を純粋関数として切り出す。
    - 共通条件: `(e.ctrlKey || e.metaKey) && !e.altKey` 必須、`e.isComposing === true` は除外。
    - 対象キー（OS メニュー accelerator `CmdOrCtrl+=` / `CmdOrCtrl+-` / `CmdOrCtrl+0` との二重発火を避ける境界）:
      - 拡大（`zoom-in`）: `e.code === 'NumpadAdd'`、または `e.key === '+'`（JIS `Shift + ;` / US `Shift + =` の `+` 入力。`e.code === 'Equal' && !e.shiftKey` は OS メニュー側担当のため対象外）
      - 縮小（`zoom-out`）: `e.code === 'NumpadSubtract'`（`e.code === 'Minus'` は OS メニュー側担当のため対象外）
      - リセット（`zoom-reset`）: `e.code === 'Numpad0'`（`e.code === 'Digit0'` は OS メニュー側担当のため対象外）

- **3. 状態管理・永続化フック（`src/hooks/useTauriZoom.ts` 新設）**
  - `src/hooks/index.ts` には再エクスポートせず、Tauri 専用フックとして `if (import.meta.env.VITE_TAURI === 'true')` ブロック内から配線する。
  - 保存先は端末ローカルの `state.json`（`kvStore` 既定の `extraKeys`、共有設定の `settings.json` には含めない）とし、KV キー名は `fragmenta_tauri_zoom_v1` とする。
  - 起動時（`hydrateKvStore()` 完了後）に `kvStore` から倍率を読み込んで適用する（未設定・不正値の場合は初期値 `1.0` を適用し、起動時の不要な `kvStore.setItem` は行わない）。
  - ユーザー操作で倍率が変化したときのみ `kvStore.setItem` で保存し、`window_set_zoom` を呼び出す（上限・下限到達時や現在値と同値になる操作時は no-op）。
  - `keydown` で補完対象キーを処理した場合は `e.preventDefault()` を呼ぶ。
  - `window_set_zoom` IPC 呼び出し失敗時は `catch` して未処理 Promise rejection にしない。
  - cleanup 時に `keydown` リスナーとメニューイベント購読を確実に解除する。

- **入力・状態マトリクス**

| 入力 / 条件                                                                                 | 期待挙動                                                         |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `zoom-in` / `CmdOrCtrl+=` / `CmdOrCtrl + NumpadAdd` / `CmdOrCtrl + +`（JIS `Shift + ;` 等） | `+0.1`（上限 `2.0` でクランプ）、変化時のみ保存・`set_zoom` 適用 |
| `zoom-out` / `CmdOrCtrl+-` / `CmdOrCtrl + NumpadSubtract`                                   | `-0.1`（下限 `0.5` でクランプ）、変化時のみ保存・`set_zoom` 適用 |
| `zoom-reset` / `CmdOrCtrl+0` / `CmdOrCtrl + Numpad0`                                        | `1.0` へリセット、変化時のみ保存・`set_zoom` 適用                |
| `keydown` 補完対象キーに一致した場合                                                        | `e.preventDefault()` を実行                                      |
| 修飾キーなし / `altKey === true` / IME 変換中（`e.isComposing === true`）                   | 無視（no-op）                                                    |
| 入力欄フォーカス中 / モーダル表示中                                                         | 有効（ブラウザ標準ズームと同等に動作）                           |
| 保存値が未設定 / 空文字・空白のみ / 非有限数・不正文字列                                    | 初期値 `1.0` を適用（不要な保存は行わない）                      |
| 保存値が有限な範囲外・刻み外（例: `0.2` / `1.23` / `3.0`）                                  | `0.1` 刻みへ丸め・`0.5〜2.0` へクランプして適用                  |
| Rust `window_set_zoom` に `NaN` / `Infinity` / 範囲外を渡した場合                           | エラーを返し、倍率を変更しない                                   |
| `window_set_zoom` IPC が失敗した場合                                                        | 未処理 Promise rejection を出さずに安全に継続                    |
| Web ビルド（`VITE_TAURI !== 'true'`）                                                       | ズーム処理・リスナーが実行されず、バンドルへ混入しない           |

- **4. Web バンドル混入防止（`scripts/checkWebBundle.ts`）**
  - `FORBIDDEN_WEB_BUNDLE_TOKENS` に `'window_set_zoom'` および `'fragmenta_tauri_zoom_v1'` を追加し、`npm run check:web-bundle` で Web ビルドへの混入を直接検知する。

- **5. 単体テスト・E2E モック**
  - フロントエンド側（`src/domain/`）: 倍率計算・丸め・クランプ・保存文字列パース（空文字・空白のみ・非有限数・不正文字列を含む）・キー判定（修飾キー / `altKey` / IME / 重複除外含む）の単体テスト。
  - フロントエンド側（`src/hooks/useTauriZoom.test.ts`）: 復元・変更・変化なし時スキップ・保存・`preventDefault()`・IPC 失敗耐性・cleanup の `createRoot` 単体テスト。
  - Rust 側: `window_set_zoom` バリデーション、`menu.rs` の `View` アクション ID・倍率表示テキスト生成の単体テスト。
  - E2E モック・最小結合検証（`e2e/tauriMock.ts` / `e2e/tauri-smoke.spec.ts`）: 未登録コマンドの不要な reject を避けるため、`e2e/tauriMock.ts` に `window_set_zoom` の no-op ハンドラを追加する。`e2e/tauri-smoke.spec.ts` には `fragmenta://menu-action`（`zoom-in`）受信 → `window_set_zoom` 呼び出し（`1.1`） → `state.json`（`fragmenta_tauri_zoom_v1`）への保存 → リロード後の復元（`window_set_zoom` が `1.1` で再呼び出しされること）を確認する最小結合テストを 1 ケース追加する。

## 完了条件

- Tauri デスクトップ版で拡大・縮小・リセットがキーボードショートカット（入力欄フォーカス中・モーダル表示中含む）および OS メニューバー（`View`）から動作し、再起動後に倍率が復元されること。
- `View > Enter Full Screen` からフルスクリーン切り替えができること（macOS 実機で英語固定ラベルおよび標準ショートカットの挙動を確認すること）。
- Web 版の表示・バンドルおよびキーボード操作に影響がないこと。
- 完了報告時に、要件・マトリクス行と実装箇所・テストケースの対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run check:tauri-bundle` および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/App.tsx` および `src/hooks/` の結合面を変更するため、`npm run build` 後に `npx playwright test e2e/tauri-smoke.spec.ts --project=blink` がパスすること。
