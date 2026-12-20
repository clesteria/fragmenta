# Task 03: タグフィルタ切替時の FLIP アニメーション安定化

## 目的

`MasonryGrid.tsx` で高さ未計測カードが 1 枚でも含まれると FLIP アニメーション全体がスキップされる問題を解消し、タグフィルタ適用・解除時の並べ替えを視覚的に一貫して表現する。

## 要件・仕様

- **`skipNextFlip` 発火条件の限定（[MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx)）**
  - `prevListResetKey` と直前に描画していたカード ID 集合（`prevChainIds`）を保持する。
  - 高さ計測 `createEffect` で `skipNextFlip = true` を立てる条件を、「列数変更でもなく、`listResetKey`（フィルタ・検索・ワークスペース・ソート）変更でもなく、カード ID 集合も変化していない純粋な高さ補正リフロー時」に限定する。
- **既存スキップ条件の維持**
  - 初期表示直後（`!hasRenderedOnce`）、段階読み込み（`isAppending`）、`prefersReducedMotion()` のスキップは維持する。
  - フィルタ適用・解除時の既存移動 FLIP と新規出現アニメーションをそのまま活かす。

## 完了条件

- タグフィルタ適用・解除時に未計測カードが含まれていても、FLIP アニメーションが全体スキップされず一貫して動作すること。
- 純粋な高さ補正リフロー時には不自然なガタつきが出ないこと。
- `npm test` および `npm run build` がパスすること。
