# モーダル表示中のグリッドカーソル一時非表示・停止

## 概要

連結フォーカスビューや設定モーダル等のオーバーレイ表示中は、背面メイソンリーグリッドのカーソル表示（`.note-cursor-beam`）を一時的に非表示または停止し、モーダルを閉じた際に元のカーソル位置へ復帰できるようにする。

## 現状と課題

- [NoteCard.tsx](../../src/components/masonry/NoteCard.tsx) の `.note-cursor-beam`（[index.css](../../src/index.css)）は `isFocused === true` の間つねに周回アニメーションが動作する。
- [App.tsx](../../src/App.tsx) ではモーダル表示中（`isAnyModalOpen || isShortcutHelpOpen`）も `focusedNoteId` をそのまま渡しているため、背面オーバーレイ越しにカーソルの光が回り続け、モーダル操作時の視覚的ノイズや不要な描画負荷になる。

## 対応方針

- `App.tsx` から `MasonryGrid` へ渡す `focusedNoteId` について、`isAnyModalOpen || isShortcutHelpOpen`（必要に応じてモバイルドロワー展開中も含む）の間は一時的に `null` を渡して非表示にする（または停止クラスを切り替える）。
- `logicalFocus` の状態（`itemId` / `isVisible`）自体はリセットせず保持し、モーダルを閉じたときに元の付箋へカーソル表示が復帰するようにする。
