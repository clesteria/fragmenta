# 付箋カード長押しアニメーションのコマ抜け・急縮小の改善

## 概要

付箋カード長押し時に、アニメーションの間のコマが抜けたようにギュッと急激に縮小して見える現象（特にモバイル表示時）を解消し、PC・モバイル双方で滑らかに縮小するよう改善する。

## 現状と課題

- [src/components/masonry/NoteCard.tsx](../../src/components/masonry/NoteCard.tsx) では、押下開始から `LONG_PRESS_VISUAL_DELAY_MS`（90ms）までは `duration-150` と `active:scale-[0.99]` が適用され、90ms 経過時に `isLongPressing = true` となって `duration-[360ms] ease-linear` と `scale-[0.95]` へクラスが切り替わる。
- トランジション進行中に `transition-duration`（150ms → 360ms）と目標スケール値（`0.99` → `0.95`）を同時に切り替えるため、特にモバイルブラウザのコンポジット処理で補間が途切れ、途中のフレームが飛んで急縮小したように見えることがある。

## 対応方針

- `transition-duration` を動的に切り替える方式をやめ、長押し中（`isLongPressing`）の縮小は独立した CSS `@keyframes` アニメーション（例：`360ms linear forwards` で `scale(0.95)` へ遷移）として適用する。
- `:active` の `active:scale-[0.99]` と長押しアニメーションが競合・補間破綻しないよう分離し、PC・モバイルともに 90ms 待機後の 360ms 間が一定の速度で滑らかに縮小するようにする。
- `motion-reduce` 指定時のアニメーション抑止は維持する。
