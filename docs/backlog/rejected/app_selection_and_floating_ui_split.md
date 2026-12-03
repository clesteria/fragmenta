# App.tsx の選択状態・下部フローティング UI・Escape 競合制御の細分化

## 概要

`src/App.tsx` 内のノート選択状態（`selectedNoteIds`）、タグ整理モード（`isManagingTags`）、下部フローティング UI（`BulkActionBar` / `TagManageBar` / `UndoToast` / `PendingSyncToast` / FAB）、および `Escape` キー解除を個別のフック・コンポーネントへ細かく分割する検討。

> [!NOTE]
> `src/App.tsx` の分割対象として採用した項目は `docs/backlog/app_*_extraction.md` として整理している。

## 棄却理由（実装しない背景）

- **退場アニメーション中の表示欠け・ガタつきリスク**:
  - `lastBulkSnapshotRef` と `lastUndoLabelRef` は、`FloatingPresence` の退場アニメーション中に件数・ラベルが `0` や空文字に戻ってちらつくのを防ぐため、レンダー中に同期更新されている。フック境界を跨いで `useEffect` ベース等にずれると 1 フレームの表示崩れが起きやすい。
- **下部 UI の排他制御と位置オフセットの分断リスク**:
  - 画面下部は「`UndoToast` ＞ `BulkActionBar` / `TagManageBar` ＞ `PendingSyncToast`」の優先順と `hasBottomToast` による FAB 位置切り替え（`bottom-20` / `bottom-6`）が密に連動しており、分散させると重なりや位置ズレを招きやすい。
- **高頻度インタラクションと `Escape` 優先順位の維持**:
  - カード選択は最も頻度が高い操作であり、`defaultModalStack` / `hasOpenDismissableLayer()` / `isShortcutHelpOpen` を参照する `Escape` 競合制御（`e.preventDefault()` 含む）と一体で管理する方が応答性と安全性が高い。
