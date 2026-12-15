# Task 05: Unsynced changes と Undo トーストのスタック表示化

- **区分**: PATCH

## 目的

未同期変更通知（`PendingSyncToast`）が表示されている状態で削除等の Undo トースト（`UndoToast`）が出現した際、`PendingSyncToast` を非表示にして上書きするのではなく縦方向に積み重ねて表示し、視覚的なチラつきや操作の引っかかりをなくす。

## 要件・仕様

- **下部フローティングバーのスタック化（`src/App.tsx` / `src/components/layout/PendingSyncToast.tsx` / `src/components/layout/UndoToast.tsx`）**
  - `showPendingSyncToast` から `!showUndoToast()` の排他条件を外し、`PendingSyncToast` と `UndoToast` を同時に表示できるようにする。
  - 画面下部中央（`bottom-5 left-1/2 -translate-x-1/2`）に縦積みコンテナ（`flex flex-col-reverse items-center gap-2` 等）を設け、下段に `PendingSyncToast`、上段に `UndoToast` を配置する（各トースト側の `fixed` 配置をコンテナ配下向けへ調整する）。
  - `FloatingPresence` による出入りのアニメーションがスタック内で自然に動作すること。
- **右下 FAB・操作バーとの干渉回避**
  - `PendingSyncToast` のみ表示されている時は従来通りモバイルで右下 FAB を上へスライド（`bottom-20`）させ、2 段スタック時はもちろん `UndoToast` 表示中（モバイル）は右下 FAB（新規作成ボタン等）を一時非表示にして画面下端の過密・重なりを回避する。

## 完了条件

- 未同期変更がある状態でカード削除等を行っても `PendingSyncToast` が消えず、その上に `UndoToast` が積み重なって表示されること。
- モバイル・PC の双方で他の下部操作 UI（`BulkActionBar`・新規作成 FAB・`StatusToast`）と操作不能な重なりを起こさないこと。
- `npm test` および `npm run build` がパスすること。
