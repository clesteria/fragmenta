# Task 08: `UndoToast`・`deleteUndo`・`filterUndo` および `note.undo` ショートカットを撤去

## 目的

削除確認ダイアログで誤削除を防げる `deleteUndo` と、実運用で使われていない `filterUndo` および関連する `UndoToast`・`note.undo` ショートカット・下部トーストコンテナを撤去する。あわせて `byosSyncStore` の自動 push 抑止条件とモバイル FAB・`BulkActionBar` の位置退避ロジックを単純化する。

## 不変条件

- 単体削除・一括削除・タグ削除は引き続き確認ダイアログ（`ConfirmDialog`）を通し、確定時のみ削除を実行する。
- `clearFilters()` のフィルタ・検索語解除の挙動自体は変更しない（`recordUndo` オプションのみ削除）。
- `byosSyncStore` の自動 push における `isAnyModalOpen()` 等の既存抑止条件は維持する。
- `StatusToast` の表示・自動消去・手動閉じ挙動に影響させない。

## 非対象・決定済みトレードオフ

- PC のみショートカットで Undo を残す案（ショートカット案内トーストを含む）は、未利用機能のためにプラットフォーム差・状態管理・テスト一式を残すことになるため採用しない。
- `PendingSyncToast` のベル常駐通知移行は Task 07 で行う。下部トーストコンテナの完全撤去は Task 07 完了後に本タスクで実施する。
- `NoteRepository.restoreSnapshot`（`src/repositories/noteRepository.ts` 等）は `src/repositories/dataTransfer.ts` のインポート処理で利用しているため維持する。
- `src/repositories/demoData.ts` に残る Undo / `Cmd/Ctrl+Z` / 自動同期の Undo 待機中抑止の記述は `version-close` でまとめて更新する。

## 要件・仕様

- **1. 撤去対象マトリクス**

| 層                | 対象ファイル                                                                                                     | 撤去・整理内容                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ストア            | `src/stores/notesStore.ts`                                                                                       | `DeleteUndoState`、`UNDO_TIMEOUT_MS`、`deleteUndo` シグナル、タイマー `createEffect`、`captureDeleteUndo`、`undoDelete`、`dismissDeleteUndo`、各削除・更新・リポジトリ切替処理内の `setDeleteUndo(...)` 呼び出し、および `filters.filterUndo` / `filters.undoClearFilters` / `filters.dismissFilterUndo` の再公開を削除                                |
| ストア            | `src/stores/filtersStore.ts`                                                                                     | `FILTER_UNDO_TIMEOUT_MS`、`FilterUndoSnapshot`、`filterUndo` シグナル、タイマー `createEffect`、`resetKey` の `createEffect` 内の `setFilterUndo(null)`、`clearFilters` の `recordUndo` オプション、`undoClearFilters`、`dismissFilterUndo` を削除                                                                                                     |
| ストア            | `src/stores/byosSyncStore.ts`                                                                                    | `isDeleteUndoActive` オプションおよび自動 push 抑止条件内の `options.isDeleteUndoActive?.()` を削除                                                                                                                                                                                                                                                    |
| ユーティリティ    | `src/hooks/noteStateUtils.ts`                                                                                    | `captureDeleteUndo` 専用の `extractTargetImageIds` を削除                                                                                                                                                                                                                                                                                              |
| バレル            | `src/hooks/index.ts`                                                                                             | `useUiFeedbackState`、`ActiveUndoInfo`、`UseUiFeedbackStateOptions` の再エクスポートを削除                                                                                                                                                                                                                                                             |
| ショートカット    | `src/hooks/shortcutDefinitions.ts` / `src/hooks/useGlobalShortcuts.ts` / `src/hooks/useGridFocusAndShortcuts.ts` | `note.undo` コマンド定義・ショートカット登録・ヘルプ項目、`canUndo` / `onUndo` ハンドラ、`activeUndo`、`recordUndo: true` 呼び出しを削除                                                                                                                                                                                                               |
| UI 状態フック     | `src/hooks/useUiFeedbackState.ts`                                                                                | ファイル削除（`UndoToast`・`mobileFabPositionClass` の撤去により残存責務がなくなるため。`isS3AutoSyncActive` は Task 07 で `byosSyncStore` 内部へ統合済みで外部参照なし）                                                                                                                                                                              |
| UI コンポーネント | `src/components/layout/UndoToast.tsx`                                                                            | ファイル削除                                                                                                                                                                                                                                                                                                                                           |
| UI コンポーネント | `src/components/layout/BulkActionBar.tsx`                                                                        | `hasBottomToast` prop、それによる非表示分岐、および位置変更用の `transition-[bottom] duration-200` を削除                                                                                                                                                                                                                                              |
| 配線              | `src/App.tsx`                                                                                                    | `UndoToast` の import / 描画、`useUiFeedbackState` の import / 呼び出し、未使用になる `isAutoSyncPausedByAuthError` の分割代入、下部トーストコンテナ（`fixed inset-x-0 bottom-5 z-40`）、`deleteUndo` / `filterUndo` / `isDeleteUndoActive` / `hasBottomToast` / `recordUndo: true` の配線を削除。モバイル FAB 位置は固定 `flex bottom-6` 等に整理する |

- **2. テスト更新**
  - `src/stores/notesStore.test.ts`: `deleteUndo` / `undoDelete` 検証を削除し、削除確定後の反映自体は維持して検証する。
  - `src/stores/filtersStore.test.ts`: `recordUndo` / `undoClearFilters` / `dismissFilterUndo` のテストを削除し、`clearFilters()` の解除挙動自体は維持して検証する。
  - `src/stores/byosSyncStore.test.ts`: `isDeleteUndoActive` の渡し値とテストケース内の `deleteUndo` 抑止・解除ステップのみを除去し、「公開 S3・GitLab・autoSync OFF の抑止、および有効条件での 5 秒後自動 push 実行」「`isAnyModalOpen()` 等の残存抑止条件」の検証は維持する。
  - `src/hooks/noteStateUtils.test.ts`: `extractTargetImageIds` のテストを削除する。
  - `src/hooks/useGlobalShortcuts.test.ts`: `note.undo` / `canUndo` / `onUndo` 関連テストを削除・整理し、`Cmd/Ctrl+Z` 押下時にショートカットが発火・`preventDefault` されないこと、および `SHORTCUT_HELP_SECTIONS` に `note.undo` が含まれないことをアサートする。
  - `src/hooks/useGridFocusAndShortcuts.test.ts`: `activeUndo: () => null` の渡し値を削除する。
  - `src/hooks/useUiFeedbackState.test.ts`: ファイル削除（`isS3AutoSyncActive` の条件分岐は Task 07 で `byosSyncStore.test.ts` の通知マトリクス検証に統合済み）。
  - `e2e/note-crud.spec.ts`: テスト名から Undo を外し、削除確定後に Undo トーストが表示されないこと、および `page.reload()` 後も削除状態が永続化されていることをアサートする。

## 完了条件

- 上記マトリクスの全ファイルから `UndoToast`・`deleteUndo`・`filterUndo`・`note.undo`・`useUiFeedbackState`・下部トーストコンテナが撤去され、残存参照がないこと。
- 削除確認ダイアログ・`clearFilters()`・`byosSyncStore` の残存抑止条件が維持されていること。
- 完了報告時に、マトリクス行と実装箇所・検証手段の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run build` 後に `npx playwright test e2e/note-crud.spec.ts --project=blink`（および変更影響のある対象 spec）がパスすること。
