# 共通フローティング要素の reduced-motion 時フェード化

## 概要

ボトムシート・下部フローティングバー・トースト等の空間遷移要素について、`prefers-reduced-motion: reduce` 環境では位置移動や拡縮のみを抑止し、不透明度（`opacity`）によるフェード効果を残すように整理する。

## 現状と課題

- [index.css](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/index.css) の `@media (prefers-reduced-motion: reduce)` にて、`.animate-bottom-sheet-up` / `.animate-bottom-sheet-down` / `.animate-toast-enter` / `.animate-toast-exit` / `.animate-floating-enter` / `.animate-floating-exit` / `.animate-focus-overlay` / `.animate-focus-overlay-out` / `.animate-focus-enter` がすべて `animation: none` となっている。
- [FloatingPresence.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/ui/FloatingPresence.tsx) および [StatusToast.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/StatusToast.tsx) では、`prefersReducedMotion()` が真の場合に退場アニメーション待ちをスキップして即座にアンマウントしている。
- [NoteChainFocusModal.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/modal/NoteChainFocusModal.tsx) の関連ボトムシートにも `motion-reduce:animate-none` が付与されており、位置移動だけでなくフェードによる出現・消滅の連続性まで失われている。

## 対応方針

- `@media (prefers-reduced-motion: reduce)` 配下では、対象要素のアニメーションを `animation: none` で完全に消すのではなく、`opacity` のみを遷移させるフェード用キーフレーム（位置移動・`scale` なし）へ差し替える。
- `NoteChainFocusModal.tsx` 等の該当要素から `motion-reduce:animate-none` を外し、CSS 側の `prefers-reduced-motion` ルールでフェードへ切り替わるように統一する。
- フェードの退場時間が通常時と同じ（または規定の duration）で動作するなら、`FloatingPresence.tsx` および `StatusToast.tsx` の `prefersReducedMotion()` 分岐の削減も併せて検討する。
