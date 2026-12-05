# Task 07: グリッドカーソルの reduced-motion 時全周明滅フォールバック

## 目的

グリッドのキーボードカーソル（`.note-cursor-beam`）について、`prefers-reduced-motion: reduce` 環境では欠けた周回グラデーションの停止をやめ、カード全周を囲む枠のゆっくりした明滅（`opacity` の呼吸）へ切り替えることで、移動を伴わずに視認性と注目度を維持する。

## 要件・仕様

- **全周枠への差し替え**
  - [index.css](../../../src/index.css) の `@media (prefers-reduced-motion: reduce)` 配下にて、`.note-cursor-beam` の欠けた `conic-gradient` を使用せず、カード全周を途切れなく囲む単色または均一グラデーション枠へ切り替える。
- **穏やかな明滅アニメーション適用**
  - 上記全周枠に対して、位置移動を伴わないゆっくりとした `opacity` の明滅アニメーション（3〜4 秒周期の穏やかな脈動）を適用し、低負荷のまま現在地としての視認性を確保する。

## 完了条件

- `prefers-reduced-motion: reduce` 環境でカード全周を囲む枠が表示され、ゆっくりした明滅で埋没せず視認できること。
- 欠けた周回グラデーションが静止表示されないこと。
- `npm test` および `npm run build` がパスすること。
