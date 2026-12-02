# メイソンリーの低い列優先配置

> [!NOTE]
> 段階的な描画負荷軽減は [masonry_infinite_scroll.md](./masonry_infinite_scroll.md)、画面外 DOM の破棄を伴う仮想化は [pending/masonry_virtual_scroll.md](./pending/masonry_virtual_scroll.md) を参照。

## 概要

`MasonryGrid` において、累積高さが最も低い列を優先して付箋を配置するロジックへ変更し、列ごとの高さの偏りを抑える。

## 現状と課題

- [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) の `renderChainGrid` は `idx % columnCount` によるラウンドロビン方式で列へ振り分けているため、特定の列に背の高い付箋が連続すると列間で大きな高さの差が生じる。
- `NoteChainUnit` / `NoteCard` は折り返しのある Markdown、タグ、非同期読み込みの画像（`loadImageBlob`）を含むため、描画前のデータだけでは正確な高さを特定できない。

## 対応方針

- 1 件配置するたびに DOM 高さを参照する（Layout Thrashing）実装は避け、描画後に `ResizeObserver` や `useLayoutEffect` 内の `itemRefs`（`getBoundingClientRect()` 等）で一括実測・キャッシュした高さ、または概算高さをもとに、累積高さが最も低い列へ振り分ける。
- 初回描画後の再配置によるチラつき、画像の遅延読み込み完了時の高さ変化、ウィンドウ幅変更時の再計算、および既存の FLIP アニメーションとの整合性を考慮して設計する。
