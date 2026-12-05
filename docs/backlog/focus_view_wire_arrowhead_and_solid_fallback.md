# 連結フォーカスビューの配線矢印化と reduced-motion 時実線フォールバック

## 概要

連結フォーカスビューの垂直バス配線および接続コネクタについて、情報の流れる方向を示す矢印（三角マーカー）を追加するとともに、`prefers-reduced-motion: reduce` 環境ではアニメーション停止時に破線が残らないよう実線へフォールバックする。

## 現状と課題

- [NoteChainFocusModal.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/modal/NoteChainFocusModal.tsx) および [index.css](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/index.css#L397-L415) では、`.bus-wire-vertical-down` / `.bus-wire-vertical-up` の破線（`repeating-linear-gradient`）フローアニメーションによって接続方向を表現している。
- `@media (prefers-reduced-motion: reduce)` でアニメーションを停止した際、アニメーション用の破線がそのまま静止するため、接続の一体感・納得感が損なわれ、接続の向き（上流→中央、中央→下流）も判別しづらくなっている。

## 対応方針

- 垂直バス配線とメイン付箋・下流付箋の接続終点側（上流から中央付箋へ向かう終点、および中央付箋から下流付箋へ向かう終点）に、方向を示す三角形・矢印マーカーを常時表示する。
- `@media (prefers-reduced-motion: reduce)` 環境では `.bus-wire-vertical-down` / `.bus-wire-vertical-up` のアニメーションを停止するだけでなく、背景の破線パターンを実線（`var(--th-accent)` 等の単色ソリッドライン）へ切り替える。
- ダーク/ライトテーマ双方での配色・線幅および既存レイアウトとの整合性を確認する。
