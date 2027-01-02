# Task 05: Card 編集系モーダルのインライン `StatusBanner` をトーストへ移行

## 目的

Card 作成・編集モーダル配下にある 3 箇所のインライン `StatusBanner` を `StatusToast` へ移行し、エラー／警告発生時のレイアウトズレとスクロール位置による見落としを解消する。

## 不変条件

- Task 01 で整理後の `CardWriteBanners.tsx` のリンク作成案内表示（`Creating linked card from: ...`）は維持する。
- `CardBodyEditor.tsx` の可視文字数超過表示（入力状態と連動する `Exceeds ...-character visible limit`）はトーストへ移行せず維持する。
- `CardImageSection.tsx` のプレビュー読込失敗時のインライン表示（`previewError` による `Failed to load image` + `Retry` ボタン）はトーストへ移行せず維持する。
- トースト表示中もモーダルを閉じずにエラー内容を読みながら修正でき、手動閉じ（×）まで消えない（`autoDismiss: false` 指定箇所）。

## 非対象・決定済みトレードオフ

- Workspace / Deck / PublicAuth 系モーダルの 6 箇所は Task 06 で移行するため、本タスクでは扱わない。
- `StatusToast` 自体の表示位置・`autoDismiss` 基盤・`ShowToastOptions` 型は Task 02 で実装済みとする。

## 要件・仕様

- **1. 対象 3 箇所の移行マトリクス**

| 対象ファイル                                                                    | 対象事象                                                                            | 移行前の表示                          | 移行後の表示                                        |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------- |
| `src/components/modal/CardWriteBanners.tsx`（呼び出し元: `CardWriteModal.tsx`） | `txError`: Card 保存・作成・削除エラーおよび送信時文字数バリデーションガード        | `StatusBanner`（`variant="danger"`）  | `onShowToast(err, 'error', { autoDismiss: false })` |
| `src/components/modal/CardImageSection.tsx`（呼び出し元: `CardWriteModal.tsx`） | `imageError`: 画像添付・WebP 変換・保存エラー（`previewError` は対象外）            | `StatusBanner`（`variant="danger"`）  | `onShowToast(err, 'error', { autoDismiss: false })` |
| `src/components/modal/CardBodyEditor.tsx`                                       | 生テキスト上限（`MAX_NOTE_RAW_LENGTH`）切り詰め通知（ペースト・通常入力・IME 確定） | `StatusBanner`（`variant="warning"`） | `onShowToast(msg, 'warning')`（既定の自動消去）     |

- **2. 配線・実装方針**
  - **トースト呼び出し配線（Task 06 と共通の契約）**:
    - `src/App.tsx` → `src/components/modal/AppModals.tsx` → `src/components/modal/CardWriteModal.tsx` へ `onShowToast` prop を追加して渡す。
    - 型は Task 02 で公開する `ShowToastOptions` を用いた `(message: string, variant?: ToastVariant, options?: ShowToastOptions) => void` とする。
  - **インライン表示・不要 state / props の撤去**:
    - `CardWriteBanners.tsx` から `txError` 用 `StatusBanner`・`StatusBanner` import・`txError` / `onDismissTxError` props を削除し、JSDoc コメントをリンク作成案内の責務に合わせて整理する。
    - `CardImageSection.tsx` から `imageError` 用 `StatusBanner`・`StatusBanner` import・`imageError` prop を削除する（`previewError` / `onRetryPreview` / `onPreviewImageError` は維持する）。
    - `CardBodyEditor.tsx` から切り詰め通知用 `StatusBanner`・`StatusBanner` import・未使用となるアイコン／`JSX`／`MAX_NOTE_RAW_LENGTH` import・`pasteTruncatedNotice` / `onDismissPasteNotice` / `onContentPaste` props を削除し、JSDoc コメントを文字数カウント付きの責務に合わせて整理する。
    - `CardWriteModal.tsx` の `txError` / `imageError` / `pasteTruncatedNotice` シグナルを削除し、全 `setTxError` 呼び出し（作成・更新・削除の `catch` および送信時文字数バリデーションガード）と `setImageError` 呼び出しを上記の `onShowToast` 呼び出しへ置き換える。
  - **生テキスト上限切り詰め通知の一本化と重複・連続発火抑止**:
    - `CardWriteModal.tsx` の `handleContentPaste` を削除し、切り詰め判定とトースト通知を `handleContentChange`（`onInput` / `onCompositionEnd`）に一本化する（超過ペースト時に `onPaste` → `onInput` で 2 回発火させない）。
    - トースト文言（`Truncated after exceeding the ${MAX_NOTE_RAW_LENGTH}-character raw limit`）はそのまま維持する。
    - 上限到達後の追加入力（1 打鍵ごとの連続発火）を抑止するため、上限未到達から上限超過へ遷移したときのみ 1 回 `onShowToast` を呼び、文字数が `MAX_NOTE_RAW_LENGTH` 未満に戻るか別 Card（または新規作成モード・親ノート）へ切り替えた時点で再通知可能に戻す。
  - 同一操作の失敗が重複発火しないよう、発生時に 1 回だけ `onShowToast` を呼ぶ。

- **3. テスト更新・追加**

| 検証対象                                              | 対象テストファイル      | アサート内容                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 生テキスト上限切り詰め通知（重複・連続発火抑止含む）  | `e2e/note-crud.spec.ts` | 既存 `dialog.getByText('Truncated after exceeding the 2048-character raw limit')` を `page.getByRole('status')` ベースへ更新する。モーダル内に旧バナーが出ないこと、追加入力（`pressSequentially('XYZ')`）で同一トーストが連打・重複しないこと、および `Exceeds 256-character visible limit` が維持されることを検証する。 |
| `txError`（保存・作成・削除失敗時の手動閉じトースト） | `e2e/note-crud.spec.ts` | エラー発生時に `role="alert"` のトーストが表示され、モーダルが閉じずに入力内容を保持したまま、手動閉じ（×）まで消えないこと。                                                                                                                                                                                             |
| `imageError`（画像添付エラー時の手動閉じトースト）    | `e2e/note-crud.spec.ts` | 不正画像や添付失敗時に `role="alert"` のトーストが表示され、モーダルが閉じず、手動閉じ（×）まで消えないこと。あわせて `previewError` のインライン `Failed to load image` + `Retry` 表示が維持されること。                                                                                                                 |

## 完了条件

- 上記マトリクスの 3 箇所から対象 `StatusBanner` が撤去され、指定の `onShowToast` 呼び出し（`variant` / `autoDismiss`）へ移行済みであること。
- `CardWriteBanners.tsx` のリンク作成案内、`CardBodyEditor.tsx` の可視文字数超過表示、`CardImageSection.tsx` の `previewError` インライン表示が維持されていること。
- 完了報告時に、マトリクス行・テスト要件と実装箇所・検証手段の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- 変更・影響のある対象 E2E spec（`e2e/note-crud.spec.ts` 等）の `npx playwright test <対象spec> --project=blink` がパスすること。
