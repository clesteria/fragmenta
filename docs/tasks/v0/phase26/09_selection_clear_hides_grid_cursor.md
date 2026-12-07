# Task 09: 付箋選択解除時のグリッドカーソル非表示化

## 目的

付箋の選択状態（単体・複数問わず）を一括解除またはキャンセルした際、表示中のグリッドカーソル（`.note-cursor-beam`）も合わせて非表示にし、選択解除の完了感を高める。論理位置（`itemId`）自体は保持し、次の方向キー操作時にその位置を起点に再開できるようにする。

## 要件・仕様

- **選択解除時のカーソル非表示化**
  - [App.tsx](../../../../src/App.tsx) の選択解除操作（`BulkActionBar` の `onClearSelection` および `handleLogicalFocusAction` の `cancel` による 1 回目の `Escape` 選択解除）時に、`setLogicalFocus((prev) => reduceLogicalFocusState(prev, prev.itemId, false))` を呼び、`itemId` を保持したまま `isVisible` のみ `false` へ遷移させる。
- **通常キャンセルとの区別維持**
  - カーソルのみが表示されていて選択がない状態での `Escape` は、従来通り `reduceLogicalFocusState(prev, null, false)` で論理位置ごと解除する。

## 完了条件

- 選択解除操作時に選択状態と合わせてグリッドカーソル表示も消えること。
- その後の方向キー押下で、直前の `itemId` を起点にカーソル移動が再開すること。
- `npm test` および `npm run build` がパスすること。
