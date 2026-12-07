# Task 02: モバイル表示における初回付箋一覧のメイソンリーチラつき防止

## 目的

モバイル端末等で読み込みスケルトン（`NotesLoadingSkeleton`）から付箋一覧（`MasonryGrid`）へ切り替わる際、一瞬だけ 3 列のメイソンリー表示になってから 1 列（シングルカラム）へ切り替わる視覚的チラつきを解消する。

## 要件・仕様

- **初期列数の推定と同期計測（[src/components/masonry/MasonryGrid.tsx](../../../../src/components/masonry/MasonryGrid.tsx)）**
  - `responsiveColumns` の初期値を固定値 `3` ではなく、`typeof window !== 'undefined' ? getColumnCount(window.innerWidth) : 3` のようにウィンドウ幅から推定する。
  - 初回のコンテナ幅（`containerRef.current.clientWidth`）の反映を `useEffect`（ペイント後）から `useLayoutEffect`（ペイント前）へ移し、サイドバー等により `window.innerWidth` とコンテナ幅に差がある場合でもブラウザのペイント前に正しい列数へ同期的に確定させる（`ResizeObserver` の購読は従来通り継続する）。
- **初回 FLIP アニメーションの抑止**
  - 幅計測の `useLayoutEffect` による初回確定が完了するまで FLIP アニメーションの `hasRenderedOnceRef.current` を立てないようにし、初期推定とコンテナ実測がズレた場合でも `3 -> 1` や `4 -> 3` などの不要な初回移動アニメーションが発火しないようにする。
  - PC 表示においてレイアウト崩れや余分な再描画・アニメーションが発生しないことを維持する。

## 完了条件

- モバイル幅で読み込み完了後に `MasonryGrid` が初回表示される際、3 列メイソンリーの一瞬のチラつきや 3 列→1 列の移動アニメーションが発生せず、最初から 1 列で描画されること。
- PC 幅での表示およびリサイズ・絞り込み時の FLIP アニメーションが従来通り動作すること。
- `npm test` および `npm run build` がパスすること。
