# Task 04: Tauri 表示フォント変更の土台（CSS 変数・OS 列挙・永続化・FOUC 対策）

## 目的

Tauri デスクトップ版限定の表示フォント変更機能の土台として、UI 全体・カード本文・等幅の 3 区分に対応する CSS カスタムプロパティ、純粋なフォント設定ロジック、端末ローカル永続化、初期描画時適用（FOUC 対策）、および OS インストール済みフォント一覧取得コマンドを整備する。モーダル UI とメニュー導線は [06_tauri_custom_display_font_modal.md](./06_tauri_custom_display_font_modal.md) で実装する。

## 不変条件

- フォント設定は端末ローカル（`src/storage/kvStore.ts` 経由、`v1.9.3` で確定した構成）に保存し、BYOS 同期対象には含めない（端末ごとにインストール済みフォントが異なるため）。
- 指定フォントが存在しない・削除された環境でも表示崩れが起きないよう、カスタムフォント設定時は必ず既定フォントスタックを末尾に連結する。未設定・リセット時は `removeProperty` で既定値へ戻す（CSP `style-src 'self'` 準拠）。
- Web 版共用の `public/theme-init.js` へ Tauri 専用処理を持ち込まず、`src/main.tsx` の `if (import.meta.env.VITE_TAURI === 'true')` 分岐内で `hydrateKvStore()` 完了直後（`mountApp()` 前）に適用する。
- `src/domain/` 配下の新規モジュールは純粋な TypeScript 層（`solid-js` 非依存）として維持する。
- Web ビルド（`npm run check:web-bundle`）へフォント列挙 IPC 呼び出し等の Tauri 専用処理を混入させない。

## 非対象・決定済みトレードオフ

- フォント設定モーダル・検索付きフォントピッカー UI・`View -> Font Settings...` メニュー項目は [06_tauri_custom_display_font_modal.md](./06_tauri_custom_display_font_modal.md) で実装する。
- `src/index.css`（現在 877 行）へのカスタムプロパティ追加は数行規模のため、CSS ファイル自体の分割は行わない。
- Rust 側の OS フォント一覧はプロセス内キャッシュを持たず都度取得する（起動中に新規インストールしたフォントを再起動不要で反映するため。`spawn_blocking` で UI ブロックを防ぐ）。
- Web 版はブラウザ設定・拡張機能でフォント変更可能なため対象外とする。

## 要件・仕様

- **1. CSS カスタムプロパティ定義（`src/index.css`・`src/components/modal/CardBodyEditor.tsx`）**
  - 既定スタック定義の二重管理を防ぐため、`:root` に `--app-font-ui-default` と `--app-font-mono-default` を定義する。
    - `--app-font-ui-default`: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Hiragino Sans', 'Noto Sans JP', sans-serif`
    - `--app-font-mono-default`: Tailwind v4 既定の `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace`
  - 3 区分のカスタムプロパティを定義し、`--app-font-ui` の既定値は `var(--app-font-ui-default)`、`--app-font-body` の既定値は `var(--app-font-ui)`（`ui` 設定を継承）、`--app-font-mono` の既定値は `var(--app-font-mono-default)` とする。
  - `--app-font-ui` は `body`（UI 全体）、`--app-font-body` は `.markdown-body` および `CardBodyEditor.tsx` の本文 `<textarea>`、`--app-font-mono` は Tailwind v4 の `@theme inline` の `--font-mono` および `.markdown-body code` / `.markdown-body pre`（`font-family: var(--app-font-mono);` 明示）へ適用する。

- **2. Rust 側 OS フォント一覧取得コマンド（`src-tauri/Cargo.toml`・`src-tauri/src/fonts.rs` 新設・`src-tauri/src/lib.rs` 登録）**
  - pure Rust クレート（`fontdb` 等）を追加し、OS インストール済みフォントのファミリー名一覧を返す非同期 Tauri コマンド `fonts_list_families` を実装する。
  - フォントスキャンは UI / IPC スレッドをブロックしないよう `tauri::async_runtime::spawn_blocking` でバックグラウンド実行する。
  - 空文字および先頭 `.` の OS 内部フォント（macOS の `.SF NS` 等）を除外し、重複除去（大文字・小文字違いの同一キーは辞書順最小の表記を採用）のうえ大文字・小文字を区別しないソート済み配列を返す。

- **3. フォント設定の純粋ドメインロジック（`src/domain/` 新設モジュール）**
  - 3 区分（`ui` / `body` / `mono`）の設定型・既定値・正規化（空白トリム・空文字は未設定扱い・制御文字除去等）。
  - `font-family` 値生成: クォート・エスケープ処理と、CSS 変数参照によるフォールバック連結（`ui` は `var(--app-font-ui-default)`、`body` は `var(--app-font-ui)`、`mono` は `var(--app-font-mono-default)`）。
  - 設定 JSON のパース／シリアライズ（不正 JSON や未知キーは安全にフォールバック）。

- **4. 永続化・適用・FOUC 対策・バンドル分離（`src/storage/tauriDisplayFonts.ts` 新設・`src/main.tsx`・`scripts/checkWebBundle.ts`）**
  - `solid-js` 非依存の Tauri 専用モジュール `src/storage/tauriDisplayFonts.ts` を新設し（Web 共用バレルから再エクスポートしない）、`kvStore` キー `fragmenta_display_fonts_v1`（`state.json` の `extraKeys` 経由で端末ローカル保存。全区分が未設定の場合はキーを `removeItem` で削除）での読み書き、即時適用（`document.documentElement.style.setProperty` / `removeProperty`）、および `fonts_list_families` の `invokeTauri` ラッパーを提供する。
  - `src/main.tsx` の `VITE_TAURI === 'true'` 分岐で `hydrateKvStore().finally(...)` 内、`mountApp()` の直前に保存済みフォント設定を適用する（適用処理で例外が発生しても `mountApp()` の実行を阻害しないよう例外を外へ漏らさない）。
  - `scripts/checkWebBundle.ts` の `FORBIDDEN_WEB_BUNDLE_TOKENS` に `fonts_list_families` および `fragmenta_display_fonts_v1` を追加し、Web ビルド非混入を機械検証する。

- **設定値・適用マトリクス**

| 区分                                  | CSS カスタムプロパティ | 設定値あり（例: `Inter`）                                  | 未設定 / `System default` / 空文字                          |
| ------------------------------------- | ---------------------- | ---------------------------------------------------------- | ----------------------------------------------------------- |
| `ui`                                  | `--app-font-ui`        | `"'Inter', var(--app-font-ui-default)"` を `setProperty`   | `removeProperty('--app-font-ui')`                           |
| `body`                                | `--app-font-body`      | `"'Inter', var(--app-font-ui)"` を `setProperty`           | `removeProperty('--app-font-body')`（`--app-font-ui` 継承） |
| `mono`                                | `--app-font-mono`      | `"'Inter', var(--app-font-mono-default)"` を `setProperty` | `removeProperty('--app-font-mono')`                         |
| `ui` のみ設定・`body` 未設定          | `--app-font-body`      | —                                                          | `--app-font-ui` を継承し本文も `ui` のフォントで描画される  |
| 破損 JSON / 未知型                    | —                      | 既定値へフォールバックし例外を出さない                     | —                                                           |
| Web ビルド（`VITE_TAURI !== 'true'`） | —                      | フォント適用・列挙処理を実行しない                         | —                                                           |

- **5. 単体テスト・E2E 検証**
  - フロントエンド側: 正規化・クォート/エスケープ・フォールバック連結・パース/シリアライズ・`setProperty` / `removeProperty` 適用の単体テスト。
  - Rust 側（`src-tauri/src/fonts.rs`）: フォント一覧取得・空文字および先頭 `.` 除外・重複除去・大文字小文字無視ソートの単体テスト。
  - E2E（`e2e/tauri-smoke.spec.ts`）: `state.json` の `extraKeys.fragmenta_display_fonts_v1` に保存済みフォント設定を入れた状態で起動し、`#root` が最初に書き換えられる（`mountApp()` 実行開始）時点を `MutationObserver` 等で捉えて、その瞬間にルート要素へ `--app-font-ui` / `--app-font-body` / `--app-font-mono` が適用済みであること（適用順序制約そのもの）および未設定の `body` が `--app-font-ui` を継承することを検証する。

## 完了条件

- 上記「要件・仕様」およびマトリクスの全項目が、対応する検証手段（単体テスト / E2E / ビルド検査）で確認済みであること（特に `mountApp()` 前のフォント適用順序は最終状態だけでなく順序制約自体をアサートする）。
- BYOS 同期データおよび Web 版のバンドル・UI に影響がないこと。
- 完了報告時に、要件・マトリクス行と実装箇所・検証手段（実際にアサートしている制約）の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run check:tauri-bundle` および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/main.tsx` および `src/storage/` の結合面を変更するため、`npm run build` 後に `npx playwright test e2e/tauri-smoke.spec.ts --project=blink` がパスすること。
