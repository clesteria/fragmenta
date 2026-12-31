# Task 06: Tauri 表示フォント設定モーダル・検索ピッカー UI とメニュー導線

## 目的

[04_tauri_custom_display_font_foundation.md](./04_tauri_custom_display_font_foundation.md) で整備した土台の上に、OS メニューバー（`View -> Font Settings...`）から開く 1 画面完結のフォント設定モーダル（種別タブ + プレビュー + 固定高さの検索付きフォントリスト）を実装する。

## 不変条件

- OS メニューバー（`View -> Font Settings...`）を唯一のアクセス導線とし、右上メニューや共通設定 UI には項目を追加しない。
- フォント設定モーダルは `import.meta.env.VITE_TAURI === 'true'` ガード内で `lazy()` 定義（動的 `import()` 自体を Web ビルドから除外）およびマウントを行い、Web ビルド（`npm run check:web-bundle`）へチャンク・トークンを混入させない。
- `DialogShell` / `ModalHeader` / `ModalOverlay`・`useModalEscape` を用い、`docs/ui_semantics_conventions.md` および SolidJS 2.0 規約（`props.*` 参照、`aria-*` 文字列属性等）に準拠する。
- 通常 UI ラベル（見出し・ボタン・フォームラベル・`aria-label`）は英語（Sentence case）で統一し、説明文・エラー文・注意文を置く場合は日英切り替えに対応する。
- メニュー項目はモーダルを開く単発アクションに留め、メニュー内でのフォント一覧表示や JS 状態との双方向同期は行わない。

## 非対象・決定済みトレードオフ

- フォント設定の保存・CSS 変数・`main.tsx` FOUC 対策・Rust OS フォント列挙コマンドは [04_tauri_custom_display_font_foundation.md](./04_tauri_custom_display_font_foundation.md) で扱う。
- 位置計算を伴うドロップダウンや画面切り替え型のサブビューは使わず、種別タブ（`UI font` / `Card body font` / `Monospace font`）・プレビュー・検索付きスクロールリストを 1 画面に収める構成を採用する。
- モーダル外枠の固定高さ数値指定は行わず（既存の `DialogShell` `scrollable` / `max-h-[90dvh]` を維持）、候補リストのスクロール窓部分のみ高さを固定することで、検索件数の増減によるモーダル縦幅の変化を防ぐ。
- `Monospace font` 区分を含め、3 区分すべて OS フォント全一覧から選択可能とし、等幅フォント限定などのフィルタ制限は行わない。
- プレビュー枠にはフォント名・`Previewing:` 等の追加ラベルを置かず、サンプル文字列のみを表示する。
- 即時反映方式を採用し、独立した `Reset to Default` ボタンや `Save` / `Cancel` ボタンは置かない（既定値へ戻す操作はリスト先頭の `System default` で行う）。

## 要件・仕様

- **1. `View` メニュー項目追加・アクション配線（`src-tauri/src/menu.rs`・`src/hooks/useTauriMenuActions.ts`）**
  - Task 03 で新設した `View` メニュー配下、ズーム項目の下にセパレーターを挟んで `Font Settings...`（アクション ID: `font-settings`、他 OS メニュー項目と揃えて Title Case）を追加する。
  - OS メニュー経由の起動時は Task 01 と同じ安全ガード（起動読み込み中・起動タイムアウト中・他モーダル／確認ダイアログ表示中の抑止）を適用する。

- **2. フォント設定モーダル（`src/components/modal/FontSettingsModal.tsx` 新設・`src/index.css` 更新）**
  - `DialogShell`（`ariaLabel="Font settings"`・`size="lg"`・`scrollable`）・`ModalHeader`（`title="Font settings"`）・`ModalOverlay` を使用し、日英切り替えエラー文言の表示用に `locale: Locale` を props で受け取る。
  - モーダルを開くたびに Rust 側（`fonts_list_families`）へ IPC 再取得し、セッション内キャッシュは行わない（アプリ起動後に新規インストールしたフォントも再起動なしで反映するため）。開閉の連打や unmount 後に古い IPC 応答が返った場合は、リクエスト ID / キャンセルフラグで破棄する。
  - 上部に横並びの種別タブ（`role="tablist"`・`aria-label="Font type"`、`role="tab"` / `aria-selected` / `aria-controls`）として `UI font`・`Card body font`・`Monospace font` の 3 区分を配置し、直下の表示領域を `role="tabpanel"`（`aria-labelledby`）として関連付ける。WAI-ARIA Tabs パターンに従い、選択中タブのみ `tabindex={0}`・非選択タブは `tabindex={-1}`（ロービング `tabindex`）とし、タブクリック時はタブにフォーカスを残し、`←` / `→` キーでタブ切替（先頭・末尾はループし、切替先タブへ `.focus()`）、`Tab` キーで検索入力欄へ移動する。
  - タブ直下にプレビュー文字列のみを配置する（現在設定フォント名の個別テキスト表示は置かず、設定済みフォントは候補リスト内のチェックマーク・`aria-selected` で確認する）。
    - プレビュー文字列は適切な改行を入れた 2 行分の領域を確保し（`line-clamp-2` 等で最大 2 行に抑え、モーダル縦幅を変えない）、CSP（`style-src 'self'`）に準拠するため、インライン `style` に頼らず、`src/index.css` のプレビュー専用 CSS カスタムプロパティ（`--app-font-preview`）を参照するクラス（既存の `.font-preview-ui` / `.font-preview-body` / `.font-preview-mono` を `.font-preview` へ統一）で描画する。英数字・日本語・等幅コード等を確認できるサンプルを表示する。
    - 初期表示直後から常にハイライト中の候補（`↑` / `↓`・ホバー含む）を `document.documentElement` の `--app-font-preview` へ設定し、プレビュー枠の書体のみに仮反映する（アプリ本体の CSS 変数更新・`state.json` 保存は行わず、モーダル閉鎖時に `document.documentElement.style.removeProperty('--app-font-preview')` で破棄する）。
    - `--app-font-preview` の値解決ルールは以下のとおりとする。

| 状態                                        | `--app-font-preview` に設定する値                                                                                      |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| カスタムフォント候補をハイライト中          | `buildFontFamilyValue(slot, candidate.value)`（該当フォント＋区分既定フォールバック）                                  |
| `System default`（`null`）をハイライト中    | `ui`: `var(--app-font-ui-default)` / `body`: `var(--app-font-ui)` / `mono`: `var(--app-font-mono-default)`             |
| ハイライトなし（`-1`、検索結果 0 件時など） | 選択中区分の現在設定値（`ui`: `var(--app-font-ui)` / `body`: `var(--app-font-body)` / `mono`: `var(--app-font-mono)`） |

- OS フォント一覧取得中はローディング状態を表示し、IPC 取得失敗時は日英切り替え対応のエラーメッセージを表示する。いずれの状態でも候補先頭の `System default` 選択によるリセットを可能とする。
- `Close` ボタン・`ModalOverlay` クリック・`useModalEscape` でモーダルを閉じる（単段制御）。
- `Enter` / クリック確定時はモーダルを閉じず（検索クエリも維持）、チェックマーク・プレビュー・アプリ全体へ即時反映し、端末ローカルへ保存する。

- **3. 検索付きフォントリスト（`src/components/modal/FontPicker.tsx` 新設）**
  - モーダル下部に検索入力欄とスクロール可能な候補リスト（高さ固定のスクロール窓、低い画面では `max-h-[90dvh]` 内で縮小可）を常設し、モーダル表示時に検索入力欄へ初期フォーカスする。
  - 検索語が空のときは先頭に `System default` を配置し、検索入力中は `"System default"` も他候補と同様に大文字・小文字を区別しない部分一致で絞り込む。候補ラベルは折り返しを禁止し、`truncate`（`...`）で省略する。
  - 検索クエリ変更時（および 0 件 → 1 件以上復帰時）のハイライト位置は、候補が 1 件以上なら先頭（`0`）、0 件なら `-1` にリセットする。
  - 保存済みフォントが OS 一覧に存在しない（削除済み）場合の初期ハイライト位置は先頭（`System default`、インデックス `0`）とする。
  - OS フォント一覧の非同期ロード完了時点で、ユーザーがまだ検索入力・ハイライト操作を行っていない場合は、選択中区分の現在設定値へハイライトとスクロール位置を再同期する（既に操作済みの場合は上書きしない）。
  - DOM フォーカスは検索入力欄に留めたまま（`SelectField.tsx` / VS Code 方式）、入力による大文字・小文字を区別しない部分一致絞り込み、上下キーによるハイライト移動（先頭・末尾はループ、`scrollIntoView({ block: 'nearest' })` で追従）、ホバーでハイライト更新、`Enter` / クリックで確定する。
  - IME 変換中（`e.isComposing` または `keyCode === 229`）の `Enter` / `Esc` は無視する（`Esc` が `window` の `useModalEscape` へ到達しても閉じない前提は [05_modal_escape_ime_guard.md](./05_modal_escape_ime_guard.md) で担保し、`FontPicker` 側で局所的な `stopPropagation()` 回避策は持たない）。
  - 検索結果が 0 件の場合は空状態（`No matching fonts` 等）を固定高さの同スクロール領域内に表示し（モーダル縦幅は変えない）、`↑` / `↓` / `Enter` は no-op とする。また `role="listbox"` を非表示にするため、検索入力欄の ARIA 状態は `aria-expanded="false"`、`aria-controls={undefined}`、`aria-activedescendant={undefined}` とし、参照切れを防ぐ。
  - タブ切替時は検索クエリをリセットし、ハイライトを切替先区分の現在設定値（候補に存在しない場合は先頭 `0`）に合わせて `scrollIntoView({ block: 'nearest' })` でスクロール位置を追従させる。あわせて非同期ロード完了前の操作済みフラグも未操作状態へリセットする。
  - UI セマンティクス準拠のため（既存 `SelectField.tsx` 規約に揃える）、検索入力欄のアクセシブルネームと `aria-activedescendant`、候補リストの `role="listbox"`（`aria-label` 付き）/ `role="option"`、適用中項目への `aria-selected`（＋チェックマーク、ハイライト項目は `aria-activedescendant` と `data-active` で区別）、装飾アイコンへの `aria-hidden="true"` を実装する。

- **4. モーダル状態統合・`src/App.tsx` の遅延ロード配線・バンドル隔離検証**
  - フォント設定モーダルの開閉状態を `src/hooks/useModalState.ts` および `src/hooks/useWorkspaceOverlayFlows.ts`（`isAnyModalOpen` / `isOverlayOpen`）へ組み込み、モーダル表示中のグローバルショートカット・BYOS 自動同期・他 OS メニュー起動（二重オープン含む）を抑止し、終了後のメイン領域フォーカス復帰を有効にする。
  - `src/App.tsx` では `import.meta.env.VITE_TAURI === 'true'` ガード内でのみ `lazy()` 定義および `<Loading fallback={<ModalLoadingFallback />}>` 付きマウントを行う。
  - `scripts/checkWebBundle.ts` の `FORBIDDEN_WEB_BUNDLE_TOKENS` に `'Font settings'` および `'No matching fonts'` を追加し、`npm run check:web-bundle` で混入を機械的に検知できるようにする。

- **操作・状態マトリクス**

| 状態 / 操作                                                     | 期待挙動                                                                                                     |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `View -> Font Settings...`（起動中 / 他モーダル表示中）         | 抑止（no-op）                                                                                                |
| フォント設定モーダル表示中に他メニュー項目または再起動          | 抑止（no-op、二重モーダルを開かない）                                                                        |
| `View -> Font Settings...`（通常時）                            | フォント設定モーダルを開き、毎回 OS フォント一覧を IPC 再取得して表示                                        |
| OS フォント一覧取得中 / 取得失敗                                | ローディングまたはエラー（日英切替）を表示しつつ、候補先頭の `System default` 選択が可能                     |
| 種別タブ（`UI font` / `Card body font` / `Monospace font`）切替 | プレビュー・リスト選択状態を切り替え、検索クエリをリセットする（`←` / `→` でタブ移動、`Tab` で検索欄へ移動） |
| 検索入力による候補絞り込み（0 件〜全件）                        | `"System default"` を含め大文字・小文字非区別部分一致で絞り込み、モーダル縦幅は変化しない                    |
| 検索結果 0 件時（および `↑` / `↓` / `Enter`）                   | 固定高さの同領域内に空状態を表示し、`↑` / `↓` / `Enter` は no-op（例外・範囲外アクセスなし）                 |
| `↑` / `↓`・ホバーによるハイライト移動                           | プレビュー枠の書体のみ仮反映（アプリ本体・保存状態は変更しない、追加ラベル表記なし）                         |
| IME 変換中に `Enter` / `Esc`                                    | 無視（確定・閉鎖を発火させない）                                                                             |
| `Enter` またはクリック                                          | 選択フォント（または `System default`）をチェック・プレビュー・全体へ即時反映保存                            |
| `Esc` / 背景クリック / `Close` ボタン                           | モーダルを閉じ、仮プレビューを破棄し、メイン領域へフォーカス復帰                                             |
| Web ビルド（`VITE_TAURI !== 'true'`）                           | モーダル・ピッカーのチャンクおよびトークンがバンドルへ含まれない                                             |

- **5. 単体テスト・E2E テスト**
  - ピッカー絞り込み・候補構築（先頭 `System default`・0 件時・削除済みフォント設定時の初期インデックス `0`）・検索変更時の先頭リセット・ロード完了時の再同期（未操作時のみ）・キーボード操作（`↑` / `↓` / `Enter` / IME 変換中無視）。
  - 仮プレビュー値解決（カスタム / `System default` / ハイライトなし）・モーダル閉鎖時の `--app-font-preview` 破棄・仮プレビュー中に本体 CSS 変数（`--app-font-ui` / `--app-font-body` / `--app-font-mono`）と `kvStore` へ書き込まない非発火制約。
  - モーダルを開くたびの IPC 再取得（非キャッシュ）および開閉連打・unmount 後の古い IPC 応答破棄。
  - メニュー起動ガード（`useTauriMenuActions.test.ts`）および `useWorkspaceOverlayFlows.ts` における `isFontSettingsOpen` 統合（`isAnyModalOpen` / `isOverlayOpen` 抑止と閉鎖後フォーカス復帰）。
  - Rust 側（`src-tauri/src/menu.rs`）: `font-settings` アクション ID の単体テスト。
  - E2E（`e2e/tauri-smoke.spec.ts`）: モック IPC（`fragmenta://menu-action` の `'font-settings'` と `fonts_list_families`）を用いて以下を自動検証する。
    - モーダル起動・二重モーダル抑止・3 区分タブ切替（検索クエリリセット、ロービング `tabindex`、`←` / `→` でのタブ移動とフォーカス追従、`Tab` での検索入力欄移動、切替先設定フォントへのスクロール追従）
    - 検索絞り込み（0 件〜全件）でモーダル縦幅が変化しないこと、0 件時の空状態表示・検索入力欄の `aria-expanded="false"` および `aria-controls` / `aria-activedescendant` 未設定・`↑` / `↓` / `Enter` の no-op
    - `↑` / `↓`・ホバーでの `--app-font-preview` 仮反映（本体 `--app-font-*` および `state.json` は不変）
    - `Enter` / クリック確定で `aria-selected`・本体 `--app-font-*`・`state.json` 保存へ即時反映されること、`System default` によるリセット
    - 取得中（遅延解決のモック IPC によるローディング表示中）に `System default` を選択できること、および取得失敗時の日英切替エラー表示と `System default` 選択可能
    - `Esc` / 背景クリック / `Close` でモーダル閉鎖・`--app-font-preview` 破棄・メイン領域へのフォーカス復帰
  - 実機確認は自動テストで代替できない OS メニューバー（`View -> Font Settings...` の実メニュー配置・クリック）および OS 実フォント一覧取得（Rust `fontdb` スキャン）・実 WebView での再起動後フォント復元のみに限定する。

## 完了条件

- 上記「要件・仕様」およびマトリクスの全項目が、対応する検証手段（単体テスト / E2E / ビルド検査 / 必要な実機確認）で確認済みであること（順序・非発火等の制約は最終状態だけでなくその制約自体をアサートする）。
- BYOS 同期データおよび Web 版のバンドル・UI に影響がないこと。
- 完了報告時に、要件・マトリクス行と実装箇所・検証手段（実際にアサートしている制約）の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run check:tauri-bundle` および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/App.tsx` および `src/hooks/` の結合面を変更するため、`npm run build` 後に `npx playwright test e2e/tauri-smoke.spec.ts --project=blink` がパスすること。
