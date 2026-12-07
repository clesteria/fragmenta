# Task 03: サイドバーの reduced-motion 条件分岐削除

## 目的

サイドバーの PC 折りたたみ・モバイルドロワー開閉に付与されている `prefersReducedMotion()` および `motion-reduce:transition-none` の分岐を削除し、開閉アイコン（`PanelLeftOpen` / `PanelLeftClose`）が予告する引き出し・格納動作との一貫性を維持しつつコード量を削減する。

## 要件・仕様

- **JS 側の分岐削除**
  - [Sidebar.tsx](../../../../src/components/layout/Sidebar.tsx) から `prefersReducedMotion` の import および PC 幅切り替え（`isCollapsed`）・モバイルドロワー開閉（`isMobileOpen`）のスキップ分岐を削除する。
- **CSS クラスの整理**
  - `Sidebar.tsx` のモバイルバックドロップおよびドロワー本体に付与されている `motion-reduce:transition-none` を削除する。

## 完了条件

- `prefers-reduced-motion: reduce` 環境でも PC 折りたたみおよびモバイルドロワーの開閉アニメーションが一貫して動作すること。
- `Sidebar.tsx` に `prefersReducedMotion` 依存が残っていないこと。
- `npm test` および `npm run build` がパスすること。
