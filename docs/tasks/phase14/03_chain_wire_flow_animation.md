# Task 03: 連結フォーカスビューのワイヤー接続方向アニメーション

## 目的

連結フォーカスビューにおいて、上流から中央、中央から下流へと向かう付箋の接続方向を視覚的に分かりやすく表現するため、SVG ワイヤーへ接続方向に流れるアニメーションを追加する。

## 要件・仕様

- **ワイヤーアニメーションの実装**
  - `src/components/modal/NoteChainFocusModal.tsx` の SVG レイヤーで描画している `wirePaths`（`<path>`）に対し、`stroke-dasharray` および `stroke-dashoffset` を用いた接続方向（`start` → `end`）へ流れるアニメーションを適用する。
  - 既存の視認性・テーマカラー（`--th-accent` 等）およびベースラインの線を損なわないよう、破線オーバーレイまたはアニメーション付き `<path>` として自然な見た目に調整する。
- **モーション低減設定への準拠**
  - `src/index.css` の `@media (prefers-reduced-motion: reduce)` 規則に従い、モーション低減が有効な環境ではアニメーションを停止して静的表示とする。

## 完了条件

- `NoteChainFocusModal` で上流・下流の連結ワイヤーが接続方向に向かって滑らかに流れるアニメーションで表示されること。
- `prefers-reduced-motion: reduce` 環境ではアニメーションが停止すること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
