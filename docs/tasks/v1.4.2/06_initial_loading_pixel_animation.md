# Task 06: 初期ローディング画面のピクセルアートアニメーション化

## 目的

[index.html](../../../index.html) の初期ローディング表示からスピナーを廃止し、`public/loading.webp`（32×32 アニメーション WebP）とインライン SVG のピクセル文字・ドット遷移アニメーションに置き換えることで、起動待ち表示を軽量（追加フォント通信・FOUT なし）に維持しつつ視認性と世界観を揃える。

## 要件・仕様

- **配置とレイアウト（[index.html](../../../index.html)）**
  - 外枠の右下固定（`items-end justify-end`）は維持し、内側の並びを `flex-col items-center` にして、`public/loading.webp` を `Now Loading`（インライン SVG ピクセル文字）の左右中央上に配置する。
  - 既存のスピナー（`animate-spin` の `<span>`）を削除し、`<img src="./loading.webp" alt="" width="32" height="32" />` を配置する。
  - ピクセルアートのにじみを防ぐため、[src/index.css](../../../src/index.css) に `image-rendering: pixelated` のクラスを定義して適用する。
- **インライン SVG ピクセル文字（[index.html](../../../index.html)）**
  - 外部 Web フォントやサブセット WOFF2 を使わず、`index.html` 内に直書きのインライン `<svg>` で `Now Loading` と末尾の 3 つのドットをピクセル文字（`<rect>` / `<path>` 等）として描画する。
  - 既存の `text-th-dock-text` から色を引き継ぐため `fill="currentColor"` を用い、`shape-rendering="crispEdges"` で輪郭のにじみを防ぐ。
  - 外枠が `aria-hidden="true"` のため、追加の非表示テキストやアクセシビリティ用重複要素は設けない。
- **ピクセルパーフェクトな拡大段階と SVG サイズ**
  - 画像は CSS px で 32 の整数倍を維持し、SVG ピクセル文字も格子に対して整数倍スケール（または画像幅に対しておおよそ 2 倍程度の横幅バランス）になる 3 段階で揃える。
    - ベース（モバイル）: 画像 `64px`（`h-16 w-16`, 2x） / SVG 文字 ベース倍率（2x 相当）
    - `md:`: 画像 `96px`（`md:h-24 md:w-24`, 3x） / SVG 文字 `md:` 倍率（3x 相当）
    - `xl:`: 画像 `128px`（`xl:h-32 xl:w-32`, 4x） / SVG 文字 `xl:` 倍率（4x 相当）
  - 具体的な `viewBox` 幅・高さはピクセル文字グリッド（例: 1 文字高 7px 等のビットマップ設計）の整数倍に合わせて実装時に確定する。
- **ドット遷移アニメーション（[index.html](../../../index.html), [src/index.css](../../../src/index.css)）**
  - 末尾の 3 つのドットは SVG 内の独立した要素（`<rect>` 等）として常時配置し、500ms ごとに `.` → `..` → `...`（1 周 1.5s）で `opacity` 遷移させる。
  - `viewBox` 幅が固定されるため、遷移中の幅変化や画像位置のガタつきが発生しない。
  - `prefers-reduced-motion: reduce` ではドット部分のアニメーションのみ停止し、`...` 固定表示にする。
  - 画像（`public/loading.webp`）はローディングが動作中であることを示すため、`prefers-reduced-motion: reduce` 時も含めてアニメーションを止めずそのまま再生する。

## 完了条件

- 初期ローディング画面でスピナーが消え、`public/loading.webp` がインライン SVG ピクセル文字 `Now Loading...` の中央上に `image-rendering: pixelated` で鮮明に表示されること。
- SVG ピクセル文字が `shape-rendering="crispEdges"` と `fill="currentColor"` を用い、外部フォント通信・FOUT なしで描画されること。
- モバイル・`md`・`xl` の各ブレークポイントで、画像が 32px の整数倍（64 / 96 / 128px）で、SVG ピクセル文字も格子に対して破綻なく拡大表示されること。
- 末尾のドットが 500ms テンポで遷移し、遷移中も画像や文字の位置がガタつかないこと。
- `prefers-reduced-motion: reduce` 有効時にドットが `...` 固定になり、画像アニメーションは動作し続けること。
- `npm test` および `npm run build` がパスすること。
