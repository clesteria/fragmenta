# 付箋選択解除時のグリッドカーソル非表示化

> [!NOTE]
> 関連項目: [focus_shortcut_enter_and_fab_hints.md](./focus_shortcut_enter_and_fab_hints.md)

## 概要

付箋の選択状態（単体・複数問わず）を一括解除またはキャンセルした際、表示中のグリッドカーソル（`.note-cursor-beam`）も合わせて非表示にする。論理位置（`itemId`）自体は保持し、次の方向キー操作時にその位置を起点にカーソルを再開できるようにする。

## 現状と課題

- [App.tsx](../../src/App.tsx) において、選択解除（`BulkActionBar` の `onClearSelection`、および `handleLogicalFocusAction` の `cancel` 時 1 回目の `Escape`）は `selectedNoteIds` のみをクリアし、`logicalFocus.isVisible` をそのまま維持している。
- このため、選択とカーソルが同時に表示されている状態で「選択解除」を実行しても、カーソル枠だけが光って残り続け、選択解除をやり切った感覚が損なわれる。

## 対応方針

- 選択解除操作（`BulkActionBar` の `onClearSelection` および `handleLogicalFocusAction` の `cancel` による選択解除）時に、`setLogicalFocus((prev) => reduceLogicalFocusState(prev, prev.itemId, false))` を呼び、`itemId` を保持したまま `isVisible` のみ `false` へ遷移させる。
- 既存の `LogicalFocusState`（[logicalFocus.ts](../../src/hooks/logicalFocus.ts)）が `itemId` と `isVisible` を分離保持しているため、状態構造を増やさずに実現できる（クリック直後の非表示起点と同じ状態になり、`Enter` / `z` 誤爆防止もそのまま機能する）。
- カーソルのみが表示されていて選択がない状態での `Escape` は、従来通り `reduceLogicalFocusState(prev, null, false)` で論理位置ごと解除する。
