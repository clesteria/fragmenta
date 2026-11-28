# Task 04: Base16 テーマにおけるセマンティックカラー階層マッピングの見直し

## 目的

Base16 カスタムテーマ（`[data-theme-custom='true']`）における `--b16-00`〜`--b16-0F` からセマンティック変数（`--th-*`）への割り当てを Base16 仕様本来の役割順へ揃え、デフォルトテーマ（One Light / One Dark Pro）との視覚階層およびカスタムテーマ適用時の意図と一致させる。

## 要件・仕様

- **Base16 仕様に沿った背景・サーフェス階層の再設計**
  - `src/index.css` の `[data-theme-custom='true']` における `--th-bg` / `--th-sidebar` / `--th-surface` / `--th-subbar` / `--th-stack-1` / `--th-stack-2` / `--th-border*` の割り当てを見直す。
  - Base16 の役割（`base00`: ベース背景、`base01`: 一段浮いた背景、`base02`: 選択・強調背景、`base03`: 枠線・控えめ要素、`base04`〜`base06`: 前景文字色）に基づき、メインカラム背景より付箋カード（`--th-surface`）が明確に浮き上がる階層順へ揃える。
- **デフォルトテーマ（One Light / One Dark Pro）との階層統一**
  - `:root` および `.dark` においても、メインカラム背景（`--th-bg`）とサイドバー（`--th-sidebar`）は同色にせず色を分けた上で、メインカラム背景と付箋（`--th-surface`）のコントラストが明確に出る背景色関係へ見直す（One Dark Pro ではメインカラム背景をより暗い黒寄り、サイドバーを濃い灰とする）。
- **中間色生成ルールの整理**
  - `color-mix(in srgb, ...)` による中間色生成は、Base16 の役割に沿った 2 色間の補間（例：バッジ用の淡い背景色など）に限定し、元の明暗階層を逆転させない。
- **波及箇所の確認**
  - `--th-bg` を参照している `src/components/layout/TopActionBar.tsx`（検索バー）や各種モーダル・サイドバー境界の視認性に不自然な点が出ないか確認する。

## 完了条件

- Base16 カスタムテーマ（ライト系・ダーク系双方）および One Light / One Dark Pro で、メイン背景・サイドバー・付箋カードの階層関係が一貫して保たれていること。
- 既存のテーマ関連単体テスト（`src/domain/theme.test.ts` 等）を含め、`npm test`、`npm run lint`、および `npm run build` がパスすること。
