# Task 05: 連結フォーカスビューの配線矢印化と reduced-motion 時実線フォールバック

## 目的

連結フォーカスビューの垂直バス配線および接続コネクタにおいて、情報の流れる方向を示す矢印（三角マーカー）を追加するとともに、`prefers-reduced-motion: reduce` 環境ではアニメーション停止時に破線が残らないよう実線へフォールバックする。

## 要件・仕様

- **コネクタ終点への矢印・三角マーカー追加とバランス調整**
  - [NoteChainFocusModal.tsx](../../../../src/components/modal/NoteChainFocusModal.tsx) において、上流主幹からメイン付箋上端へ向かう終点およびメイン付箋下端から下流分岐へ向かう各接続終点に、視認しやすいサイズの三角形・矢印マーカー（上流終点 `12px×9px`、下流終点 `8px×10px`）を常時表示する。
  - 縦横配線の交点・起点の丸マーカーは矢印より主張が強くならないようサイズを抑える（`h-1.5 w-1.5`）。
- **横向きワイヤーのフローアニメーション追加と reduced-motion 時の実線フォールバック**
  - [index.css](../../../../src/index.css) に横向きフロー（`.bus-wire-horizontal-left` / `.bus-wire-horizontal-right`）を追加し、通常時は縦ワイヤーと統一された破線フローを表示する。
  - `@media (prefers-reduced-motion: reduce)` にて、`.bus-wire-vertical-down` / `.bus-wire-vertical-up` / `.bus-wire-horizontal-left` / `.bus-wire-horizontal-right` のアニメーションを停止するだけでなく、背景の破線パターンを実線（`color-mix(in srgb, var(--th-accent) 75%, transparent)`）へ切り替える。
- **背景オーバーレイの減光・ぼかし強化とテーマ整合**
  - reduce 時や背後に画像サムネイルがある場合でもテーマを問わずワイヤーが背景に溶け込まないよう、`NoteChainFocusModal.tsx` の `ModalOverlay` で背景の暗さとぼかし（`!bg-black/75 !backdrop-blur-sm`）を強める。
  - ダーク・ライトテーマ双方で配色・線幅・接続位置にズレが生じないことを確認する。

## 完了条件

- 通常環境・`prefers-reduced-motion: reduce` 環境の双方で、矢印マーカーにより上流→中央→下流の方向が明確に視認できること。
- `prefers-reduced-motion: reduce` 環境では破線ではなく実線として描画されること。
- `npm test` および `npm run build` がパスすること。
