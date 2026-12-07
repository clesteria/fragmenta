# Task 02: 共通フローティング要素の reduced-motion 時フェード化

## 目的

ボトムシート・下部フローティングバー・トースト等の空間遷移要素について、`prefers-reduced-motion: reduce` 環境では位置移動や拡縮のみを抑止し、不透明度（`opacity`）によるフェード効果を残すように整理する。

## 要件・仕様

- **CSS 側でのフェードフォールバック定義**
  - [index.css](../../../../src/index.css) の `@media (prefers-reduced-motion: reduce)` にて、`.animate-bottom-sheet-up` / `.animate-bottom-sheet-down` / `.animate-toast-enter` / `.animate-toast-exit` / `.animate-floating-enter` / `.animate-floating-exit` / `.animate-focus-overlay` / `.animate-focus-overlay-out` / `.animate-focus-enter` を `animation: none` で消すのではなく、位置移動・`scale` を含まない `opacity` のみのフェード用アニメーションへ差し替える。
- **コンポーネント・プレゼンス制御の整理**
  - [NoteChainFocusModal.tsx](../../../../src/components/modal/NoteChainFocusModal.tsx) の関連ボトムシートおよびオーバーレイから `motion-reduce:animate-none` を削除し、CSS 側の `prefers-reduced-motion` ルールでフェードへ切り替わるように統一する。
  - [FloatingPresence.tsx](../../../../src/components/ui/FloatingPresence.tsx) および [StatusToast.tsx](../../../../src/components/layout/StatusToast.tsx) について、フェード退場の完了までマウントを維持するよう `prefersReducedMotion()` による即時アンマウント分岐を削除する。

## 完了条件

- `prefers-reduced-motion: reduce` 環境でボトムシート・下部バー・トーストが位置移動や拡縮をせず `opacity` フェードのみで出現・退場すること。
- `FloatingPresence.tsx` および `StatusToast.tsx` から不要な `prefersReducedMotion` 分岐が除去されていること。
- `npm test` および `npm run build` がパスすること。
