# Task 04: 連結フォーカスビューの前後遷移における reduced-motion 抑止解除

## 目的

連結フォーカスビューで上流・下流の付箋へ移動する際の遷移アニメーションについて、`prefers-reduced-motion: reduce` 環境での抑止を解除し、情報フローの方向感を維持する。

## 要件・仕様

- **コンポーネント側クラスの整理**
  - [NoteChainFocusModal.tsx](../../../../src/components/modal/NoteChainFocusModal.tsx) のフォーカスキャンバス（`canvasAnimationClass`）に付与されている `motion-reduce:animate-none` を削除する。
- **CSS 側抑止ルールの除外**
  - [index.css](../../../../src/index.css) の `@media (prefers-reduced-motion: reduce)` ブロックから `.animate-focus-from-prev` および `.animate-focus-from-next` を除外し、±14px の小変位による方向遷移を常時有効とする。

## 完了条件

- `prefers-reduced-motion: reduce` 環境でも連結フォーカスビューの上流・下流ノード遷移時に方向感を示すアニメーションが動作すること。
- `npm test` および `npm run build` がパスすること。
