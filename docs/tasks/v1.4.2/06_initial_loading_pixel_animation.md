# Task 06: 初期ローディング画面のピクセルアートアニメーション化

## 目的

[index.html](../../../index.html) の初期ローディング表示からスピナーを廃止し、`public/loading.webp`（32×32 アニメーション WebP）とドット遷移アニメーションに置き換えることで、起動待ち表示を軽量に維持しつつ視認性と表現を整える。

## 要件・仕様

- **配置とレイアウト（[index.html](../../../index.html)）**
  - 外枠の右下固定（`items-end justify-end`）は維持し、内側の並びを `flex-col items-center` にして、`public/loading.webp` を `Now Loading` の左右中央上に配置する。
  - 既存のスピナー（`animate-spin` の `<span>`）を削除し、`<img src="./loading.webp" alt="" width="32" height="32" />` を配置する。
  - ピクセルアートのにじみを防ぐため、[src/index.css](../../../src/index.css) に `image-rendering: pixelated` のクラスを定義して適用する。
- **ピクセルパーフェクトな拡大段階と文字サイズ**
  - CSS px で 32 の整数倍を維持し、文字幅のおおよそ半分程度になる 3 段階で揃える。
    - ベース（モバイル）: 画像 `64px`（`h-16 w-16`, 2x） / 文字 `text-lg`
    - `md:`: 画像 `96px`（`md:h-24 md:w-24`, 3x） / 文字 `md:text-2xl`
    - `xl:`: 画像 `128px`（`xl:h-32 xl:w-32`, 4x） / 文字 `xl:text-4xl`
- **ドット遷移アニメーション（[index.html](../../../index.html), [src/index.css](../../../src/index.css)）**
  - `Now Loading` の末尾の 3 つのドットは 500ms ごとに `.` → `..` → `...`（1 周 1.5s）で遷移させる。
  - 幅変化による画像位置のガタつきを防ぐため、3 つの `<span>` に `.` を常時配置し、`opacity` 切替で表現する（レイアウト幅を固定）。
  - `prefers-reduced-motion: reduce` ではドット部分のアニメーションのみ停止し、`...` 固定表示にする。
  - 画像（`public/loading.webp`）はローディングが動作中であることを示すため、`prefers-reduced-motion: reduce` 時も含めてアニメーションを止めずそのまま再生する。

## 完了条件

- 初期ローディング画面でスピナーが消え、`public/loading.webp` が `Now Loading...` の中央上に `image-rendering: pixelated` で鮮明に表示されること。
- モバイル・`md`・`xl` の各ブレークポイントで、画像が 32px の整数倍（64 / 96 / 128px）で表示されること。
- 末尾のドットが 500ms テンポで遷移し、遷移中も画像や文字の位置がガタつかないこと。
- `prefers-reduced-motion: reduce` 有効時にドットが `...` 固定になり、画像アニメーションは動作し続けること。
- `npm test` および `npm run build` がパスすること。
