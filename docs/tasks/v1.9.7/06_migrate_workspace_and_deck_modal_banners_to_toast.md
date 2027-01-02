# Task 06: Workspace / Deck / Auth 系モーダルのインライン `StatusBanner` をトーストへ移行

## 目的

Workspace・Deck・PublicAuth 各モーダル配下にある 6 箇所のインライン `StatusBanner`（`variant="danger"`）を `StatusToast`（`autoDismiss: false`）へ移行し、モーダル内でのエラー表示ルートを Task 05 と合わせて統一する。

## 不変条件

- 全 6 箇所とも、ユーザーが閉じるボタン（×）を押すまでエラーメッセージが消えない（`autoDismiss: false`）。
- エラー発生時にモーダルが勝手に閉じず、ユーザーが入力内容を保持したまま修正・再試行できる。
- ただし `RemoteConflictError` 発生時は既存通りトーストを発火せず、モーダルまたは削除確認を閉じて競合解決フローへ委譲する（`WorkspaceModal` / `WorkspaceBasicModal` / `WorkspaceRemoteModal`）。
- エラーメッセージの文言（日英対応箇所を含む）は移行前と同一の内容を維持する。

## 非対象・決定済みトレードオフ

- Card 編集系モーダルの 3 箇所は Task 05 で移行済みとする。
- `StatusToast` 自体の表示位置・`autoDismiss` 基盤・`ShowToastOptions` 型は Task 02 で実装済みとする。

## 要件・仕様

- **1. 対象 6 箇所の移行マトリクス**

| 対象ファイル                                           | 削除するローカル state | 対象事象（実コードのエラー経路）                                                                                                                                                                              | 移行後の表示                                        |
| ------------------------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `src/components/modal/PublicAuthModal.tsx`             | `error`                | S3 認証情報未入力（`handleSubmitS3`）・GitLab OAuth Client ID 未入力（`handleLoginGitLab`）                                                                                                                   | `onShowToast(err, 'error', { autoDismiss: false })` |
| `src/components/modal/WorkspaceSwitchConfirmModal.tsx` | `errorMessage`         | 未同期変更の破棄失敗（`handleDiscard`）・切替前同期失敗（`handleSync`）                                                                                                                                       | `onShowToast(err, 'error', { autoDismiss: false })` |
| `src/components/modal/WorkspaceBasicModal.tsx`         | `formError`            | Workspace 名未入力・日付フォーマット検証失敗・作成/更新失敗（`handleSubmit`、`RemoteConflictError` は非発火）                                                                                                 | `onShowToast(err, 'error', { autoDismiss: false })` |
| `src/components/modal/WorkspaceRemoteModal.tsx`        | `formError`            | Target Workspace ID 未入力/重複/不正形式・URL/認証設定検証失敗（`buildValidatedPayload`）、接続/保存失敗（`executeSubmit`、`RemoteConflictError` は非発火）、ログイン前保存失敗（`handleSaveAndLoginGitLab`） | `onShowToast(err, 'error', { autoDismiss: false })` |
| `src/components/modal/WorkspaceModal.tsx`              | `formError`            | 全 Workspace エクスポート失敗（`handleExportAll`）・Workspace 削除失敗（`handleDelete`、`RemoteConflictError` は非発火）                                                                                      | `onShowToast(err, 'error', { autoDismiss: false })` |
| `src/components/modal/DeckModal.tsx`                   | `formError`            | Deck 名未入力・Deck 参照バリデーション失敗（`validateDeckLinks`）・保存失敗（`handleSubmit`）                                                                                                                 | `onShowToast(err, 'error', { autoDismiss: false })` |

- **2. 配線・実装方針**
  - **トースト呼び出し配線（Task 05 と共通の契約）**:
    - `src/App.tsx` → `src/components/modal/AppModals.tsx` から `PublicAuthModal` / `WorkspaceSwitchConfirmModal` / `WorkspaceModal` / `DeckModal` へ `onShowToast` prop を渡す。
    - `WorkspaceModal` はサブビューの `WorkspaceBasicModal` / `WorkspaceRemoteModal` へ `onShowToast` をそのまま伝播する。
    - 型は Task 02 で公開する `ShowToastOptions` を用いた `(message: string, variant?: ToastVariant, options?: ShowToastOptions) => void` とする。
  - **インライン表示・不要 state・未使用コンポーネントの撤去**:
    - 上記 6 ファイルから `StatusBanner`（`variant="danger"`）の描画と不要になった `StatusBanner` import を削除する。
    - マトリクス記載のローカルエラーシグナル（`error` / `errorMessage` / `formError`）および関連の `set*Error(null)` クリア処理を削除し、各エラー発生箇所を `onShowToast(message, 'error', { autoDismiss: false })` 呼び出しへ切り替える。
    - Task 03・Task 05 完了後に本タスクを実施することで参照が 0 件となる `src/components/ui/StatusBanner.tsx` を削除する。
  - **`RemoteConflictError` の非発火維持**:
    - `WorkspaceModal.tsx`（`handleDelete`）、`WorkspaceBasicModal.tsx`（`handleSubmit`）、`WorkspaceRemoteModal.tsx`（`executeSubmit`）の `err instanceof RemoteConflictError` 分岐ではトーストを発火せず、既存のモーダル／削除確認クローズ処理を維持する。
  - 既存 E2E・UI セマンティクス規約（`docs/ui_semantics_conventions.md`）に従い、エラー発生時の `role="alert"` は `StatusToast` 側で満たされることを確認する。

- **3. テスト更新・追加**

| 検証対象                                                  | 対象テストファイル                                                                      | アサート内容                                                                                                                                                                                                                             |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WorkspaceRemoteModal` のキー未入力エラー（既存破壊箇所） | `e2e/tauri-s3.spec.ts`                                                                  | 既存 `editDialog.getByRole('alert')` を `page.getByRole('alert')` ベースへ更新する。モーダル内に旧バナーが出ないこと、モーダルが閉じず入力値を保持すること、および手動閉じ（`Close notification`）までトーストが消えないことを検証する。 |
| Web 版モーダルのバリデーション／操作エラー                | 対象 E2E spec（`e2e/filters-and-decks.spec.ts` / `e2e/bulk-and-workspaces.spec.ts` 等） | 移行対象モーダルでエラー発生時に `page.getByRole('alert')` でトーストが表示され、モーダルが閉じずに入力内容を保持し、手動閉じボタン（`Close notification`）で消去できることを検証する。                                                  |
| `RemoteConflictError` 時の非発火                          | 対象 E2E spec またはコンポーネント／結合確認                                            | `RemoteConflictError` 発生時に `onShowToast` が呼ばれず、既存のクローズ／競合解決フローへ委譲されることを確認する。                                                                                                                      |

## 完了条件

- 上記マトリクスの 6 箇所から対象 `StatusBanner` およびローカルエラーシグナルが撤去され、`onShowToast(err, 'error', { autoDismiss: false })` へ移行済みであること。
- `src/components/ui/StatusBanner.tsx` が削除され、`src/`・`e2e/` 内に `StatusBanner` の参照が残っていないこと。
- `WorkspaceModal` / `WorkspaceBasicModal` / `WorkspaceRemoteModal` において `RemoteConflictError` 時の非発火・既存クローズ処理が維持されていること。
- 完了報告時に、マトリクス行・テスト要件と実装箇所・検証手段の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- 変更・影響のある対象 E2E spec（`e2e/tauri-s3.spec.ts` 等）の `npx playwright test <対象spec> --project=blink` がパスすること。
