# Task 03: エラー・警告表示の常駐通知（`pushPersistentNotification`）への統一

## 目的

時間経過で消えると見落としや確認不能につながるエラー・警告（インポート失敗・データ修復警告・エクスポート失敗）を、`Notifications` ベルへの常駐通知＋トースト連動（`pushPersistentNotification`）へ統一する。あわせて、`Close` ボタンしかない独立エラーモーダル（`ImportConfirmModal` のエラー分岐）を撤去し、通知ルートの基準を揃える。

## 不変条件

- `ImportConfirmModal` の「3 択（リモート／ローカル／キャンセル）」および「2 択確認（ローカル／キャンセル）」の既存フロー・文言・挙動を維持する。
- 常駐通知はすべて `dismissible: true` とし、ユーザーが個別 Dismiss および Clear all で消去できる。
- データ修復警告が起動時・Workspace 切替時に複数件同時に返された場合でも、互いに上書きされて欠落しない。

## 非対象・決定済みトレードオフ

- フォーム・モーダル内の操作エラー（`StatusBanner` 9 箇所）の移行は Task 05 / Task 06 で `autoDismiss: false` トーストへ統一するため、本タスクでは扱わない。
- `WorkspaceModal.tsx` の `handleExportAll` 失敗表示は Task 06 管轄のため、`dataTransferStore` のエクスポート失敗時にエラーを再 throw する既存契約は維持する。
- フォント一覧取得失敗 UI の整理は Task 04 で扱う。

## 要件・仕様

- **1. 通知表示ルートの基準**

| 事象の種類                                                                                     | 表示ルート                                                      |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| その場で判断・選択を強制する必要があるもの（競合確認・起動タイムアウト復旧・破壊的操作確認等） | モーダル                                                        |
| 時間経過で消えると困るもの（継続中の異常、自動修復の事実、原因詳細を読み直したい失敗）         | `pushPersistentNotification`（`dismissible: true`）             |
| モーダル・フォーム内操作に閉じたエラー（修正中に読み続ける必要があるもの）                     | `showToast(..., { autoDismiss: false })`（Task 05 / 06 で移行） |
| 単発操作の即時フィードバックで消えても問題ないもの（コピー失敗、共有リンク先不在等）           | `showToast`（既定の自動消去）                                   |

- **2. 移行対象の通知仕様マトリクス**

| 対象事象                                         | 発生経路                                           | `key`                                                     | `variant` | `dismissible` | 同一内容再発時                                   | 後続成功時                               | 主な検証箇所                                              |
| ------------------------------------------------ | -------------------------------------------------- | --------------------------------------------------------- | --------- | ------------- | ------------------------------------------------ | ---------------------------------------- | --------------------------------------------------------- |
| インポート読込失敗                               | `dataTransferStore.reportImportError`              | `import-error`                                            | `error`   | `true`        | ベル通知は 1 件のままトーストを再表示            | `clearNotificationByKey('import-error')` | `dataTransferStore.test.ts` / `e2e/import-export.spec.ts` |
| インポート実行失敗                               | `dataTransferStore.handleConfirmImport`（`catch`） | `import-error`                                            | `error`   | `true`        | ベル通知は 1 件のままトーストを再表示            | `clearNotificationByKey('import-error')` | `dataTransferStore.test.ts`                               |
| データ修復警告                                   | `notesStore.flushRepairWarnings` → `onWarning`     | 内容ベースハッシュキー（`notificationUtils.ts` 純粋関数） | `warning` | `true`        | 同一メッセージは重複排除（異なる警告は全件保持） | 手動 Dismiss                             | `notesStore.test.ts` / `notificationUtils.test.ts`        |
| 単体エクスポート失敗（Web / Tauri TopActionBar） | `TopActionBar` 呼び出し配線（`App.tsx`）           | `export-error`                                            | `error`   | `true`        | ベル通知は 1 件のままトーストを再表示            | `clearNotificationByKey('export-error')` | `dataTransferStore.test.ts`（reject 契約維持） / 配線確認 |
| 単体エクスポート失敗（Tauri メニュー）           | `useTauriMenuActions`（`export`）                  | `export-error`                                            | `error`   | `true`        | ベル通知は 1 件のままトーストを再表示            | `clearNotificationByKey('export-error')` | `useTauriMenuActions.test.ts`                             |
| 全件エクスポート失敗（Tauri メニュー）           | `useTauriMenuActions`（`export-all-workspaces`）   | `export-error`                                            | `error`   | `true`        | ベル通知は 1 件のままトーストを再表示            | `clearNotificationByKey('export-error')` | `useTauriMenuActions.test.ts`                             |

- **3. 常駐通知ストアの同一内容再発時トースト再表示**
  - `src/stores/notificationsStore.ts` の `PushPersistentNotificationOptions` に、同一キー・同一内容で `changed === false` となった場合でも `alsoToast` が有効ならトーストを再表示するオプション（例: `repeatToastOnUnchanged?: boolean`）を追加する。
  - 既定値は `false` とし、既存呼び出し（`useSourceErrorNotifications` 等）の重複再通知抑止は変更しない。

- **4. インポート失敗の移行**
  - `src/stores/dataTransferStore.ts` から `importError` シグナルおよび `clearImportError` を削除し、読込失敗時（`reportImportError`）および実行失敗時（`handleConfirmImport` 内の `catch`）の両方を `pushPersistentNotification`（`key: 'import-error'`、`variant: 'error'`、`dismissible: true`、`repeatToastOnUnchanged: true`）へ変更する。
  - インポート成功時は `clearNotificationByKey('import-error')` を呼んで既存のインポート失敗通知を自動消去する。
  - `src/components/modal/ImportConfirmModal.tsx` からエラーモーダル分岐・`importError` / `onClearImportError` props・不要になる `StatusBanner` import・エラーモーダル用 `useModalEscape` を削除し、確認ダイアログ（3 択／2 択）に専念させる。
  - `src/hooks/useWorkspaceOverlayFlows.ts`・`src/components/modal/AppModals.tsx`・`src/App.tsx` から `importError` / `onClearImportError` の配線を削除する。

- **5. データ修復警告の移行**
  - `src/App.tsx` の `createNotesStore` 呼び出しにおける `onWarning` を、`pushPersistentNotification`（`variant: 'warning'`、`dismissible: true`）へ変更する。
  - `flushRepairWarnings`（`consumeRepairWarnings`）で複数件が同時に返る場合に `upsertNotification` の同一キー上書きで消えないよう、内容ベースのハッシュキー生成関数を `src/hooks/notificationUtils.ts` へ純粋関数として切り出す（`src/App.tsx` には直書きしない）。キーには既存通知キーとの衝突を避けるため固定プレフィックス（例: `repair-warning:<hash>`）を付与する。
  - 同一メッセージは同一キーで重複排除し、異なるメッセージの警告はすべて別件としてベル通知に保持する。

- **6. エクスポート失敗の移行**
  - `dataTransferStore.ts` の `handleExportWorkspaceJsonGz` / `handleExportAllWorkspacesJsonGz` の失敗時再 throw 契約は維持する（`WorkspaceModal.tsx` の Task 06 管轄フローと競合させない）。
  - `src/hooks/useTauriMenuActions.ts` の `export` / `export-all-workspaces` 失敗時の通知を `options.showToast(..., 'error')` から `pushPersistentNotification`（`key: 'export-error'`、`variant: 'error'`、`dismissible: true`、`repeatToastOnUnchanged: true`）へ切り替え、成功時は `clearNotificationByKey('export-error')` を呼ぶ。
  - `useTauriMenuActions` の不要になる `showToast` オプションを削除し、`src/App.tsx` の呼び出し配線と引数型を整合させる。
  - `TopActionBar.tsx` 経由の単体エクスポート（現行 `void props.onExportWorkspaceJsonGz?.()`）も対象に含め、`App.tsx` の呼び出し配線で成功時に `clearNotificationByKey('export-error')`、失敗時に `catch` して `pushPersistentNotification`（`key: 'export-error'`、`variant: 'error'`、`dismissible: true`、`repeatToastOnUnchanged: true`）へ流す（unhandled rejection を防ぐ）。フォールバック文言は `useTauriMenuActions.ts` と同じく `resolveLocalizedErrorMessage` で揃える（`en: 'Failed to export workspace'` / `ja: 'Workspace のエクスポートに失敗しました'`）。

- **7. 単体テスト・E2E テストの更新**
  - `src/stores/notificationsStore.test.ts`: `repeatToastOnUnchanged: true` 指定時に同一キー・同一内容の再通知でベル通知が増えずにトーストのみ再表示されること、既定（`false`）では再表示されないことをアサートする。
  - `src/stores/dataTransferStore.test.ts`: 読込失敗（`reportImportError`）および実行失敗（`handleConfirmImport`）時に `pushPersistentNotification` が `key: 'import-error'` / `variant: 'error'` / `dismissible: true` / `repeatToastOnUnchanged: true` で呼ばれること、成功時に `clearNotificationByKey('import-error')` が呼ばれること、およびエクスポート失敗時の再 throw 契約が維持されることをアサートする（旧 `importError` シグナル依存テストを更新）。
  - `src/hooks/useTauriMenuActions.test.ts`: `export` / `export-all-workspaces` 失敗時に常駐通知コールバックが `key: 'export-error'` / `variant: 'error'` / `dismissible: true` / `repeatToastOnUnchanged: true` で呼ばれること、成功時に `clearNotificationByKey('export-error')` が呼ばれることをアサートする（旧 `showToast` 配線依存を更新）。
  - `src/hooks/useWorkspaceOverlayFlows.test.ts`: `importError` の受け渡しを削除する。
  - `src/stores/notesStore.test.ts` および `src/hooks/notificationUtils.test.ts`: 複数件の修復警告が同時に返る場合に全件が `onWarning` 経由で通知されること、内容ベースハッシュキー生成＋`upsertNotification` 経由で異なる警告は全件保持され同一メッセージのみ重複排除されることを直接アサートする。
  - `e2e/import-export.spec.ts`: 破損ファイルインポート時の検証を、`dialog`（`Import error`）が表示されないこと、`StatusToast`（`role="alert"`）および `Notifications` ベル常駐通知に表示されて個別 Dismiss できることへ更新する。

## 完了条件

- 上記「要件・仕様」およびマトリクスの全項目が、対応する単体テストおよび `e2e/import-export.spec.ts` で確認済みであること。
- `ImportConfirmModal.tsx` にエラーモーダル分岐・`StatusBanner` import・エラーモーダル用 `useModalEscape` がなく、`importError` / `onClearImportError` および `useTauriMenuActions` の不要な `showToast` 配線が残存していないこと。
- 完了報告時に、要件・マトリクス行と実装箇所・検証手段（キー衝突防止や `variant` / `dismissible` のアサート、E2E 検証）の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- ストア層・フック層・モーダル配線を変更し、`e2e/import-export.spec.ts` を更新するため、`npm run build` 後に対象範囲の `npx playwright test --project=blink` がパスすること。
