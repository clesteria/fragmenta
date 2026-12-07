# Task 01: モバイル表示時の付箋一覧左右余白の調整

## 目的

モバイル幅（`md` 未満）表示時における付箋一覧（[MasonryGrid.tsx](../../../../src/components/masonry/MasonryGrid.tsx)）の左右余白を少し増やし、選択枠やグリッドカーソル枠が画面端へ接して見える状態を解消する。

## 要件・仕様

- **モバイル時左右余白の調整**
  - [MasonryGrid.tsx](../../../../src/components/masonry/MasonryGrid.tsx) のルートコンテナの左右 padding を `px-1`（`4px`）から `px-2.5`（`10px`）または `px-3`（`12px`）程度へ増やし、[NoteCard.tsx](../../../../src/components/masonry/NoteCard.tsx) の選択リング（`ring-2`）およびグリッドカーソル（`.note-cursor-beam` の `-inset-[2px]` ＋ `drop-shadow`）の外側に視認しやすい余白を確保する。
  - モバイル 1 列表示時の本文横幅の圧迫を抑えつつ、ピン留め／通常セクション見出しボタン（`px-1.5`）や上部ヘッダとの水平位置のバランスを確認する。

## 完了条件

- `md` 未満の画面幅で、付箋カードの選択枠およびグリッドカーソル枠が画面左右端に接せず視認しやすい余白が確保されていること。
- `npm test` および `npm run build` がパスすること。
