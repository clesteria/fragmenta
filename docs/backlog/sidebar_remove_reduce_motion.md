# サイドバーの reduced-motion 条件分岐削除

## 概要

サイドバーの PC 折りたたみ・モバイルドロワー開閉に付与されている `prefersReducedMotion()` および `motion-reduce:transition-none` の分岐を削除し、開閉操作と空間移動の一貫性・納得感を維持しつつコード量を削減する。

## 現状と課題

- [Sidebar.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/Sidebar.tsx#L128-L180) にて、PC の幅切り替え（`isCollapsed`）とモバイルドロワーの開閉（`isMobileOpen`）の双方で `prefersReducedMotion()` を判定し、タイマーおよび `requestAnimationFrame` 処理をスキップする分岐が存在する。
- [Sidebar.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/Sidebar.tsx#L232-L244) のモバイルバックドロップおよびドロワー本体に `motion-reduce:transition-none` が付与されている。
- 実機（iOS の「視差効果を減らす」有効環境）の標準アプリでも画面遷移のスライドアニメーション自体は維持されており、ユーザー自身の開閉操作に対する一貫した動きを消すメリットよりも、JS 分岐の複雑化・操作に対する違和感のデメリットが上回っている。

## 対応方針

- `Sidebar.tsx` から `prefersReducedMotion` の import および分岐処理（PC 幅切り替え・モバイルドロワー開閉のスキップ分岐）を削除する。
- モバイルバックドロップおよびドロワー本体の `motion-reduce:transition-none` クラスを削除する。
- 削除後、PC 折りたたみ・モバイルドロワー開閉の動作および関連テストを確認する。
