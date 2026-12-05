# 連結フォーカスビューの前後遷移における reduced-motion 抑止解除

## 概要

連結フォーカスビューで上流・下流の付箋へ移動する際の遷移アニメーションについて、`prefers-reduced-motion: reduce` 環境での抑止を解除し、情報フローの方向感を維持する。

## 現状と課題

- [NoteChainFocusModal.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/modal/NoteChainFocusModal.tsx) のフォーカスキャンバス（`canvasAnimationClass`）に `motion-reduce:animate-none` が付与されている。
- [index.css](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/index.css) の `@media (prefers-reduced-motion: reduce)` に `.animate-focus-from-prev` と `.animate-focus-from-next` が含まれている。
- これらはユーザー自身のクリック操作直後に発生する ±14px 程度の小変位（180ms）であるが、抑止されることで「上流へ遡ったのか、下流へ進んだのか」という文脈が読み取りにくくなっている。

## 対応方針

- `NoteChainFocusModal.tsx` のキャンバス要素から `motion-reduce:animate-none` を削除する（`animate-focus-enter` の扱いはモーダル全体のフェード方針に合わせる）。
- `src/index.css` の `@media (prefers-reduced-motion: reduce)` ブロックから `.animate-focus-from-prev` および `.animate-focus-from-next` を除外する。
