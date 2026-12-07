# Task 01: メイン領域の `scrollbar-gutter` 設定と余白調整

## 目的

検索・絞り込み条件の有無によって縦スクロールバーが表示・非表示に切り替わる際、付箋一覧コンテナの横幅変動による Masonry レイアウトのガタつきを防止する。

## 要件・仕様

- **付箋一覧スクロールコンテナへの `scrollbar-gutter` 適用（[src/index.css](../../../../src/index.css), [src/App.tsx](../../../../src/App.tsx)）**
  - `src/index.css` に `.notes-scroll-container { scrollbar-gutter: stable both-edges; }` を定義し、`App.tsx` の付箋一覧スクロール領域（`flex-1 overflow-y-auto`）へ適用する。
- **左右ガター追加に伴う余白調整（[src/components/masonry/MasonryGrid.tsx](../../../../src/components/masonry/MasonryGrid.tsx)）**
  - カスタムスクロールバー幅（`8px`）が左右両端に確保される前提で、既存の見た目を維持するため `MasonryGrid.tsx` の横パディングを `px-3 md:px-6` から `px-1 md:px-4`（左右各 `-8px`）に調整する。
  - OS のオーバーレイスクロールバー設定（スクロール時のみ表示）ではガター領域が `0px` になる点も仕様上許容する。

## 完了条件

- 絞り込み条件の付与・解除で件数が大きく増減しても、付箋カードの横幅・カラム配置が左右にガタつかないこと。
- 左右の視覚的余白が従来の `px-3 md:px-6` と同等に保たれること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
