# Task 04: システムフォント一覧の取得失敗時 UI を 2 択ダイアログ／通知へ整理

## 目的

Tauri デスクトップ版の `FontSettingsModal` において、OS フォント一覧の取得に失敗した際に空のリスト・検索窓付きモーダルを表示する挙動を廃止し、カスタムフォント設定の有無に応じて「2 択の確認ダイアログ」または「エラー通知のみ」へ切り替える。

## 不変条件

- `import.meta.env.VITE_TAURI === 'true'` 分岐配下に閉じ込め、Web ビルドバンドル（`check:web-bundle`）へ Tauri 専用モジュール・文言を混入させない。
- OS フォント一覧の取得に成功した場合は、従来通り `FontSettingsModal` が正常に開き、スロット選択・検索・仮プレビュー・保存が行える。
- 取得失敗時に「Cancel（そのままにする）」を選んだ場合、現在の `displayFontSettings` および適用済み CSS 変数は一切変更されない。
- 取得失敗時のエラー通知は Task 03 の基準に従い `pushPersistentNotification`（`variant: 'error'`、`dismissible: true`）を使用する。

## 非対象・決定済みトレードオフ

- `ui` / `body` / `mono` スロットを個別にリセットする 3 択・チェックボックス UI は作らず、「すべて `System default` に戻す」一括リセットの 2 択とする。
- `FontSettingsModal` のフォント選択・プレビュー自体のデザイン変更や、OS フォント一覧のセッション内キャッシュ導入は行わない。

## 要件・仕様

- **1. 取得失敗時の分岐マトリクス**

| `listSystemFontFamilies()` 結果 | カスタムフォント設定（`ui` / `body` / `mono` のいずれかが非 `null`） | 表示 UI                                                                                                        | ユーザー操作後の挙動                                                                                                                           |
| ------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 成功                            | あり / なし                                                          | `FontSettingsModal` を表示（`clearNotificationByKey('font-list-load-error')` を実行）                          | 従来通りフォント変更可能                                                                                                                       |
| 失敗                            | 1 スロット以上あり                                                   | `FontSettingsModal` は表示せず、`ConfirmDialog`（2 択）のみを表示（`pushPersistentNotification` は発行しない） | `Cancel`: 変更なし / `Reset to System default`: 3 スロットすべて `null` にして保存・適用                                                       |
| 失敗                            | なし（全スロット `System default`）                                  | `FontSettingsModal` もダイアログも表示しない                                                                   | `pushPersistentNotification`（`key: 'font-list-load-error'`、`variant: 'error'`、`dismissible: true`、`repeatToastOnUnchanged: true`）のみ表示 |

- **2. 取得タイミングと状態管理**
  - メニュー等からフォント設定を開く要求を受けたタイミングで `listSystemFontFamilies()` を取得し、成功時のみ `clearNotificationByKey('font-list-load-error')` を呼んだうえで取得済み `families` を props で渡して `FontSettingsModal` をマウントする（失敗時に一瞬モーダルがちらつくのを防ぐ）。
  - 取得中、および `FontSettingsModal` または 2 択 `ConfirmDialog` が既に開いている間の重複リクエストは進行中フラグ等で抑止する。
  - 2 択ダイアログの状態・IPC 呼び出し・リセット処理は `src/App.tsx` に直書きせず、Tauri 境界（`useTauri*` 等、既存規約に従ったモジュール）へ分離し、Web 側バレルから再エクスポートしない。
  - 2 択 `ConfirmDialog` の表示状態は `src/hooks/useWorkspaceOverlayFlows.ts` の `isAnyModalOpen()` 判定に含め、表示中は背後ショートカットを抑止し閉鎖後にメイン領域へフォーカスを復帰させる。
  - 追加する Tauri 専用の通知 `key`（`'font-list-load-error'`）およびダイアログ固有文言のうち Web 側に出現し得ないトークンを `scripts/checkWebBundle.ts` の `FORBIDDEN_WEB_BUNDLE_TOKENS` に追加する。

- **3. 既存コードの整理・文言規約**
  - `src/components/modal/FontSettingsModal.tsx`: `listSystemFontFamilies()` の再取得処理、`isLoadingFonts` / `fontsError` シグナル、`families` シグナル、`isStaleFontRequest` 依存、および不要になる `locale` props と `getLocalizedText` / `Locale` import を削除し、取得済み `families: readonly string[]` を props で受け取る形に変更する（`useModalEscape` と `--app-font-preview` の cleanup は維持する）。
  - `src/components/modal/FontPicker.tsx`: `isLoading` / `loadError` props、`Loading system fonts...` 表示、および `<p role="alert">` 表示を削除する。
  - `src/components/modal/fontPickerUtils.ts` / `fontPickerUtils.test.ts`: 未使用になる `shouldResyncFontPickerHighlight`・`isStaleFontRequest` とその単体テストを削除する。
  - 2 択 `ConfirmDialog` のラベルは `title: 'Failed to load system fonts'`、`cancelLabel: 'Cancel'`、`confirmLabel: 'Reset to System default'` とする。
  - 日英メッセージ（2 択ダイアログ説明文・エラー通知文言）は `getLocalizedText(locale, { en, ja })` で定義し、見出し・ボタンは英語 Sentence case、UI 概念名（`System default`）は日英とも英語表記で統一する。

- **4. 単体テスト・E2E テスト**
  - 単体テストで、上記マトリクスの全 3 行（成功時のモーダル表示＋`clearNotificationByKey('font-list-load-error')`、失敗＋カスタム設定あり時の `ConfirmDialog` 表示＋`pushPersistentNotification` 非発火、失敗＋全スロット `System default` 時の `key` / `variant` / `dismissible` / `repeatToastOnUnchanged`）および「Cancel 時に設定不変」「リセット時に全スロット `null` 保存・適用」「取得中・表示中の二重起動抑止」をアサートする。
  - `e2e/tauri-smoke.spec.ts` の既存フォント設定テスト 3 件を更新する。
    - 取得中ローディング表示・モーダル内 `role="alert"`（日本語／英語）を検証する 2 テストを、取得失敗時の 2 択 `ConfirmDialog`（カスタム設定あり）とエラー通知のみ（全スロット `System default`）の検証へ置き換える。
    - モーダル開閉連打による古い IPC 応答破棄・ロード完了再同期の 1 テストを、新仕様（成功時のみ取得済み一覧でマウント・取得中の二重要求抑止）に合わせて更新する。

## 完了条件

- 上記「要件・仕様」およびマトリクスの全項目が、対応する単体テストおよび `e2e/tauri-smoke.spec.ts` で確認済みであること。
- 完了報告時に、要件・マトリクス行と実装箇所・検証手段（非発火・設定不変・通知呼び出し・E2E 検証のアサート）の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）および `npm run check:tauri-bundle` がパスすること。
- ランタイム分岐・状態遷移・`e2e/tauri-smoke.spec.ts` を変更するため、`npm run build` 後に `npx playwright test e2e/tauri-smoke.spec.ts --project=blink` がパスすること。
