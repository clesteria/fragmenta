# モバイル表示における初回付箋一覧のメイソンリーチラつき防止

## 概要

モバイル端末等で読み込みスケルトン（`NotesLoadingSkeleton`）から付箋一覧（`MasonryGrid`）へ切り替わる際、一瞬だけ 3 列のメイソンリー表示になってから 1 列（シングルカラム）へ切り替わる視覚的チラつきを解消する。

## 現状と課題

- [src/components/masonry/MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) の `responsiveColumns` の初期値が `useState(3)` に固定されており、実際のコンテナ幅（`containerRef.current.clientWidth`）の計測がペイント後の `useEffect` で行われている。
- [src/App.tsx](../../src/App.tsx) では読み込み中に `NotesLoadingSkeleton` のみが表示され `MasonryGrid` はマウントされていないため、読み込み完了直後の初回描画ではモバイル幅でも `columnCount = 3` で一度ペイントされてしまう。
- ペイント後の `useEffect` で `getColumnCount(width)` が `1` を返して再描画される際、FLIP アニメーション用の `useLayoutEffect` で既に `hasRenderedOnceRef.current = true` になっていると、3 列から 1 列へ移動する不要なアニメーションも発生し得る。

## 対応方針

- `responsiveColumns` の初期値を `3` 固定ではなく、`typeof window !== 'undefined' ? getColumnCount(window.innerWidth) : 3` のようにウィンドウ幅から推定する（モバイルでは初回レンダー時点から 1 列になる）。
- 初回のコンテナ幅（`el.clientWidth`）の反映を `useEffect`（ペイント後）から `useLayoutEffect`（ペイント前）へ移し、PC 表示でサイドバー等により `window.innerWidth` とコンテナ幅に差がある場合でも、ブラウザのペイント前に正しい列数へ同期的に確定させる（`ResizeObserver` の購読は従来通り継続する）。
- 幅計測の `useLayoutEffect` による初回確定が完了するまで FLIP アニメーションの `hasRenderedOnceRef.current` を立てないようにし、万が一初期推定とコンテナ実測がズレても `3 -> 1` や `4 -> 3` などの不要な初回移動アニメーションが発火しないようにする。
- PC 表示への影響：ペイント前に同期的に正しい列数へ確定するため、PC 表示でのレイアウト崩れや余分な再描画・アニメーション等のネガティブな影響はない。
