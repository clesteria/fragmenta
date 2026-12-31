# Task 06: Tauri 表示フォント設定モーダル・検索ピッカー UI とメニュー導線

## 目的

[04_tauri_custom_display_font_foundation.md](./04_tauri_custom_display_font_foundation.md) で整備した土台の上に、OS メニューバー（`View -> Font Settings...`）から開くフォント設定モーダルおよび VS Code テーマ選択方式の検索付きフォントピッカー UI を実装する。

## 不変条件

- OS メニューバー（`View -> Font Settings...`）を唯一のアクセス導線とし、右上メニューや共通設定 UI には項目を追加しない。
- フォント設定モーダルは `import.meta.env.VITE_TAURI === 'true'` ガード内で `lazy()` 定義（動的 `import()` 自体を Web ビルドから除外）およびマウントを行い、Web ビルド（`npm run check:web-bundle`）へチャンク・トークンを混入させない。
- `DialogShell` / `ModalHeader` / `ModalOverlay`・`useModalEscape` を用い、`docs/ui_semantics_conventions.md` および SolidJS 2.0 規約（`props.*` 参照、`aria-*` 文字列属性等）に準拠する。
- 通常 UI ラベル（見出し・ボタン・フォームラベル・`aria-label`）は英語（Sentence case）で統一し、説明文・エラー文・注意文を置く場合は日英切り替えに対応する。
- メニュー項目はモーダルを開く単発アクションに留め、メニュー内でのフォント一覧表示や JS 状態との双方向同期は行わない。

## 非対象・決定済みトレードオフ

- フォント設定の保存・CSS 変数・`main.tsx` FOUC 対策・Rust OS フォント列挙コマンドは [04_tauri_custom_display_font_foundation.md](./04_tauri_custom_display_font_foundation.md) で扱う。
- 位置計算を伴うドロップダウンは使わず、モーダル内のオーバーレイ / サブビューとしての検索付きピッカーを採用する。
- 即時反映方式を採用し、独立した `Reset to Default` ボタンや `Save` / `Cancel` ボタンは置かない（既定値へ戻す操作はピッカー先頭の `System default` で行う）。

## 要件・仕様

- **1. `View` メニュー項目追加・アクション配線（`src-tauri/src/menu.rs`・`src/hooks/useTauriMenuActions.ts`）**
  - Task 03 で新設した `View` メニュー配下、ズーム項目の下にセパレーターを挟んで `Font Settings...`（アクション ID: `font-settings`、他 OS メニュー項目と揃えて Title Case）を追加する。
  - OS メニュー経由の起動時は Task 01 と同じ安全ガード（起動読み込み中・起動タイムアウト中・他モーダル／確認ダイアログ表示中の抑止）を適用する。

- **2. フォント設定モーダル（`src/components/modal/FontSettingsModal.tsx` 新設）**
  - `DialogShell`（`ariaLabel="Font settings"`）・`ModalHeader`（`title="Font settings"`）・`ModalOverlay` を使用し、日英切り替えエラー文言の表示用に `locale: Locale` を props で受け取る。
  - モーダルを開くたびに Rust 側（`fonts_list_families`）へ IPC 再取得し、セッション内キャッシュは行わない（アプリ起動後に新規インストールしたフォントも再起動なしで反映するため）。開閉の連打や unmount 後に古い IPC 応答が返った場合は、リクエスト ID / キャンセルフラグで破棄する。
  - UI・カード本文・等幅の 3 区分それぞれに、現在のフォント名を表示する選択トリガーボタンとプレビュー文字列を配置する。
    - 3 区分すべてが `System default` の状態でもロール＋アクセシブルネームで一意に識別できるよう、各トリガーボタンへ区分名を含む `aria-label`（またはラベル紐付け）を付与する。
    - プレビュー文字列は CSP（`style-src 'self'`）に準拠するため、インライン `style` に頼らず Task 04 で定義する CSS カスタムプロパティ（`--app-font-ui` / `--app-font-body` / `--app-font-mono`）を参照するクラスで描画し、英数字・日本語・等幅コード等を確認できるサンプルを表示する。
    - 保存済みフォントが OS フォント一覧に存在しない場合もトリガーには現在の設定名を表示し、ピッカーから `System default` 等へ切り替えられる状態を維持する。
  - OS フォント一覧取得中はローディング状態を表示し、IPC 取得失敗時は日英切り替え対応のエラーメッセージを表示する。いずれの状態でもトリガーボタンからピッカーを開け、候補先頭の `System default` 選択によるリセットを可能とする。
  - `Close` ボタン・`ModalOverlay` クリック・`useModalEscape` でモーダルを閉じる。ピッカー表示中の `Esc` および `ModalOverlay`（モーダル外背景）クリック時はモーダルを巻き込まずピッカーのみを閉じる（`Esc` は `useModalEscape` のハンドラ分岐またはスタック積み上げで 2 段階制御する）。
  - フォント選択時はプレビュー・アプリ全体へ即時反映し、端末ローカルへ保存する。

- **3. 検索付きフォントピッカー（`src/components/modal/FontPicker.tsx` 新設）**
  - トリガーボタン押下でモーダル内に検索入力欄とスクロール可能な候補リストを開き、検索入力欄へ初期フォーカスする。ピッカーを閉じたときは元のトリガーボタンへフォーカスを復帰する。
  - 検索語が空のときは先頭に `System default` を配置し、検索入力中は `"System default"` も他候補と同様に大文字・小文字を区別しない部分一致で絞り込む。
  - DOM フォーカスは検索入力欄に留めたまま（`SelectField.tsx` / VS Code 方式）、入力による大文字・小文字を区別しない部分一致絞り込み、上下キーによるハイライト移動（先頭・末尾はループ、`scrollIntoView({ block: 'nearest' })` で追従）、`Enter` / クリックで確定する。
  - IME 変換中（`e.isComposing` または `keyCode === 229`）の `Enter` / `Esc` は無視する（`Esc` が `window` の `useModalEscape` へ到達しても閉じない前提は [05_modal_escape_ime_guard.md](./05_modal_escape_ime_guard.md) で担保し、`FontPicker` 側で局所的な `stopPropagation()` 回避策は持たない）。
  - 検索結果が 0 件の場合は空状態（`No matching fonts` 等）を表示し、`↑` / `↓` / `Enter` は no-op とする。
  - `Esc` 押下時および背景オーバーレイクリック時はモーダル全体を閉じず、ピッカーのみを閉じる。
  - UI セマンティクス準拠のため（既存 `SelectField.tsx` 規約に揃える）、検索入力欄のアクセシブルネームと `aria-activedescendant`、候補リストの `role="listbox"`（`aria-label` 付き）/ `role="option"`、適用中項目への `aria-selected`（ハイライト項目は `aria-activedescendant` と `data-active` で区別）、装飾アイコンへの `aria-hidden="true"` を実装する。

- **4. モーダル状態統合・`src/App.tsx` の遅延ロード配線・バンドル隔離検証**
  - フォント設定モーダルの開閉状態を `src/hooks/useModalState.ts` および `src/hooks/useWorkspaceOverlayFlows.ts`（`isAnyModalOpen` / `isOverlayOpen`）へ組み込み、モーダル表示中のグローバルショートカット・BYOS 自動同期・他 OS メニュー起動（二重オープン含む）を抑止し、終了後のメイン領域フォーカス復帰を有効にする。
  - `src/App.tsx` では `import.meta.env.VITE_TAURI === 'true'` ガード内でのみ `lazy()` 定義および `<Loading fallback={<ModalLoadingFallback />}>` 付きマウントを行う。
  - `scripts/checkWebBundle.ts` の `FORBIDDEN_WEB_BUNDLE_TOKENS` に `'Font settings'` および `'No matching fonts'` を追加し、`npm run check:web-bundle` で混入を機械的に検知できるようにする。

- **操作・状態マトリクス**

| 状態 / 操作                                                      | 期待挙動                                                                                     |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `View -> Font Settings...`（起動中 / 他モーダル表示中）          | 抑止（no-op）                                                                                |
| フォント設定モーダル表示中に他メニュー項目または再起動           | 抑止（no-op、二重モーダルを開かない）                                                        |
| `View -> Font Settings...`（通常時）                             | フォント設定モーダルを開き、毎回 OS フォント一覧を IPC 再取得して表示                        |
| OS フォント一覧取得中 / 取得失敗                                 | ローディングまたはエラー（日英切替）を表示しつつ、ピッカー経由で `System default` 選択が可能 |
| トリガーボタン押下                                               | 検索付きピッカーが開き、検索語が空の状態で先頭に `System default` を表示                     |
| ピッカーで検索入力                                               | `"System default"` を含め大文字・小文字を区別せず部分一致で候補を絞り込む                    |
| ピッカーで検索結果 0 件時（および `↑` / `↓` / `Enter`）          | 空状態を表示し、`↑` / `↓` / `Enter` は no-op（例外・範囲外アクセスを起こさない）             |
| ピッカーで IME 変換中に `Enter` / `Esc`                          | 無視（確定・閉鎖を発火させない）                                                             |
| ピッカーで `↑` / `↓` + `Enter` またはクリック                    | 選択フォント（または `System default`）を即時適用・保存しピッカーを閉じる                    |
| ピッカー表示中に `Esc`（入力欄・リスト項目問わず）/ 背景クリック | ピッカーのみ閉じ、モーダルは開いたまま維持                                                   |
| ピッカー非表示中に `Esc` / 背景クリック / `Close` ボタン         | モーダルを閉じ、メイン領域へフォーカス復帰                                                   |
| Web ビルド（`VITE_TAURI !== 'true'`）                            | モーダル・ピッカーのチャンクおよびトークンがバンドルへ含まれない                             |

- **5. 単体テスト**
  - ピッカー絞り込み・候補構築（先頭 `System default`・0 件時）・キーボード操作（`↑` / `↓` / `Enter` / IME 変換中無視）・`Esc` 2 段階制御・メニュー起動ガード（`useTauriMenuActions.test.ts`）の単体テスト。
  - Rust 側（`src-tauri/src/menu.rs`）: `font-settings` アクション ID の単体テスト。

## 完了条件

- Tauri デスクトップ版の `View -> Font Settings...` からモーダルを開き、3 区分それぞれの検索・選択・即時反映・`System default` リセット・再起動後復元ができること。
- ピッカー表示中の `Esc` および背景クリックがモーダルを巻き込まずにピッカーだけ閉じること。
- BYOS 同期データおよび Web 版のバンドル・UI に影響がないこと。
- 完了報告時に、要件・マトリクス行と実装箇所・テストケースの対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run check:tauri-bundle` および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/App.tsx` および `src/hooks/` の結合面を変更するため、`npm run build` 後に `npx playwright test e2e/tauri-smoke.spec.ts --project=blink` がパスすること。
