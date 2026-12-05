# Task 05: 連結フォーカスビューの配線矢印化と reduced-motion 時実線フォールバック

## 目的

連結フォーカスビューの垂直バス配線および接続コネクタにおいて、情報の流れる方向を示す矢印（三角マーカー）を追加するとともに、`prefers-reduced-motion: reduce` 環境ではアニメーション停止時に破線が残らないよう実線へフォールバックする。

## 要件・仕様

- **コネクタ終点への矢印・三角マーカー追加**
  - [NoteChainFocusModal.tsx](../../../src/components/modal/NoteChainFocusModal.tsx) において、上流主幹からメイン付箋上端へ向かう終点およびメイン付箋下端から下流分岐へ向かう終点側（または各接続終点）に、接続方向を示す三角形・矢印マーカーを常時表示する。
- **reduced-motion 時の実線フォールバック**
  - [index.css](../../../src/index.css) の `@media (prefers-reduced-motion: reduce)` にて、`.bus-wire-vertical-down` / `.bus-wire-vertical-up` のアニメーションを停止するだけでなく、背景の破線パターンを実線（`var(--th-accent)` 等の単色ソリッドライン）へ切り替える。
- **テーマ整合**
  - ダーク・ライトテーマ双方で配色・線幅・接続位置にズレが生じないことを確認する。

## 完了条件

- 通常環境・`prefers-reduced-motion: reduce` 環境の双方で、矢印マーカーにより上流→中央→下流の方向が明確に視認できること。
- `prefers-reduced-motion: reduce` 環境では破線ではなく実線として描画されること。
- `npm test` および `npm run build` がパスすること。
