# グリッドカーソルの reduced-motion 時全周明滅フォールバック

## 概要

グリッドのキーボードカーソル（`.note-cursor-beam`）について、`prefers-reduced-motion: reduce` 環境では現在の「欠けた周回グラデーションの停止」をやめ、カード全周を囲む枠のゆっくりした明滅（`opacity` の呼吸）へ切り替えることで、移動を伴わずに視認性と注目度を維持する。

## 現状と課題

- [index.css](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/index.css#L429-L452) の `.note-cursor-beam` は `conic-gradient` の半分以上（`0deg`〜`190deg`）が `transparent` であり、通常時は `note-cursor-orbit` による周回アニメーションで全周枠として視認される設計になっている。
- `@media (prefers-reduced-motion: reduce)`（[index.css](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/index.css#L468)）で `animation: none` にすると、初期角度のまま上辺〜右辺の一部だけ線が付いた欠けた枠になり、macOS 等の `reduce` 環境でカーソルとして機能していない。
- 一方で、一覧グリッドでのカーソル操作は流し見・ナビゲーションの場面であり、テキストエディタのキャレットと同様に現在地が埋没しない表現が必要となる。周回移動を残すと遅い速度でも視差的な移動感・引っかかりが残るため、位置移動のない明滅表現が適している。

## 対応方針

- `@media (prefers-reduced-motion: reduce)` 配下の `.note-cursor-beam` について、欠けた `conic-gradient` を使用せず、カード全周を途切れなく囲む単色または均一グラデーション枠へ切り替える。
- 上記全周枠に対して、位置移動を伴わないゆっくりとした `opacity` の明滅アニメーション（例：3〜4 秒周期の穏やかな脈動）を適用し、低負荷のまま現在地としての視認性を確保する。
- macOS / モバイル等の `prefers-reduced-motion: reduce` 有効環境で実機・エミュレーション確認を行う。
