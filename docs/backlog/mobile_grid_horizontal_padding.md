# モバイル表示時の付箋一覧左右余白の調整

## 概要

モバイル幅（`md` 未満）表示時における付箋一覧（[MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx)）の左右余白を少し増やし、付箋の選択枠やグリッドカーソル枠が画面端へ接して見える状態を解消する。

## 現状と課題

- [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) のルートコンテナのクラスが `space-y-6 px-1 pt-3 pb-24 md:px-4 md:pt-5 md:pb-24` となっており、親要素 `.notes-scroll-container`（[App.tsx](../../src/App.tsx)）にも左右 padding がないため、`md` 未満では画面端から付箋カード外縁までの余白が `4px`（`px-1`）しかない。
- 一方、[NoteCard.tsx](../../src/components/masonry/NoteCard.tsx) の選択状態（`ring-2`・`shadow-md`）およびグリッドカーソル表示（`.note-cursor-beam` の `-inset-[2px]` と [index.css](../../src/index.css) の `filter: drop-shadow(0 0 4px ...)`）はカード外側へ張り出すため、`4px` の余白では枠線や光彩がほぼ画面端にくっついて見える。

## 対応方針

- [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) のモバイル時左右 padding を `px-1`（`4px`）から `px-2.5`（`10px`）または `px-3`（`12px`）程度へ調整し、選択リングやカーソル光彩を含めても画面端との間に視認しやすい余白が残るようにする。
- モバイル 1 列表示時の本文横幅の圧迫を抑えつつ、セクション見出し（ピン留め／その他）や上部ヘッダとの水平位置のバランスを確認する。
