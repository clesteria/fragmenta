# グリッドカーソル位置に応じた無限スクロール先読み

## 概要

[MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) で段階表示（無限スクロール）が行われている際、論理カーソルが描画済み範囲の末尾付近へ到達したタイミングで次バッチを先読みし、方向キーのみで全付箋を途切れなく移動できるようにする。

## 現状と課題

- `MasonryGrid.tsx` は通常グループの付箋を `visibleNormalCount` 件まで段階描画し、下端の `loadMoreSentinelRef` がビューポートに入ったときのみ `getNextVisibleCount` で表示件数を増やしている。
- 論理カーソル探索（`findNextSpatialItem` in [logicalFocus.ts](../../src/hooks/logicalFocus.ts)）は現在描画済みの `itemRefs` のみを対象とするため、描画済み末尾の行に達すると `hasMoreNormal === true` でも `null` が返り、下方向キーで未描画の付箋へ直接進めない。

## 対応方針

- `MasonryGrid.tsx`（または `MasonryGridHandle`）に、指定要素が描画済み通常グループの末尾付近（例: 最終行や残り数件以内）にあるかを判定する仕組み、または追加描画をトリガーするハンドラを追加する。
- カーソル移動先が末尾付近に入った際、あるいは `hasMoreNormal` が残った状態で下端へ達した際に自動で `getNextVisibleCount` を進めて先読みし、遅延なく次の付箋へ移動できるようにする。
- 大量データ時でも不要な一括描画にならないよう、既存の段階サイズ単位での先読みを維持する。
