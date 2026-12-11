# Task 03: カーソル時 FAB へのフォーカスビューボタン追加とアニメーション統一

## 目的

付箋一覧で方向キーカーソルがアクティブになっている際に表示される FAB 群へ、フォーカスビューを開くボタン（`Enter` キー対応・キーヒント表示付き）を追加する。あわせて、カーソル中は「新規追加 (`n`)」FAB を非表示にしてカーソル用アクションのみを右端縦積みで表示し、他の FAB 群と同じ `FloatingPresence` による出現・退場アニメーションへ統一する。

## 要件・仕様

- **カーソル中の「新規追加」FAB 非表示化とアニメーション統一（[App.tsx](../../../src/App.tsx)）**
  - カーソルアクティブ時（`activeCursorNote() !== null`）は「新規追加 (`n`)」FAB を非表示とし、上下スライドアニメーション（`transition-[bottom,...]`）を廃止する。
  - 「新規追加 (`n`)」FAB とカーソル用 FAB 群の切り替えは `BulkActionBar` と同じく `FloatingPresence`（`animate-floating-enter` / `animate-floating-exit`）で統一する。
- **カーソル用 FAB 群の構成・配置・並び順（[App.tsx](../../../src/App.tsx)・[SingleNoteActionFabs.tsx](../../../src/components/ui/SingleNoteActionFabs.tsx)）**
  - 右端縦積み（`right-6`、`flex flex-col items-end gap-2`、Task 02 に従いモバイル下部トースト時のみ `bottom-20`・PC は `bottom-6` 固定）で統一する。
  - 既存の `SingleNoteActionFabs` の並び順（`BulkActionBar` / `NoteChainFocusModal`）に倣い、下から以下の順で配置する（該当条件を満たすもののみ表示）。
    1. **編集 (`e`)**: `!isReadOnly()` の場合のみ表示。
    2. **共有 (`s`)**: `isPublicReady()` の場合のみ表示（`hasPendingChanges()` 時は無効化）。
    3. **フォーカス (`Enter`)**: 通常・閲覧専用モードを問わず表示。アイコン・キーヒントは [BulkActionBar.tsx](../../../src/components/layout/BulkActionBar.tsx) と揃え、`BookOpen` アイコンおよび `KeyHintBadge`（`CornerDownLeft` アイコン）を表示し、押下時は `setModalState({ mode: 'focus', noteId: fabNote().id })` を呼び出す。

## 完了条件

- 一覧画面で方向キーにより付箋へカーソルを当てた際、「新規追加 (`n`)」FAB が消えて代わりに右端縦積みのカーソル用 FAB 群（下から「編集 (`e`)」「共有 (`s`)」「フォーカス (`Enter`)」）が `FloatingPresence` で表示されること。
- フォーカスビューボタン押下でフォーカスビューが開き、閲覧専用モードでもカーソルアクティブ時にフォーカスビューボタンが利用できること。
- `npm test`、`npm run lint`、`npm run build`、および `npx playwright test` がパスすること。
