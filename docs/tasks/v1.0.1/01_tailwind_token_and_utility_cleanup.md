# Task 01: Tailwind テーマトークン・ユーティリティ記述の整理

## 目的

過去の整理タスク（[03_tailwind_readability_cleanup.md](../v0/phase28/03_tailwind_readability_cleanup.md)）で取りこぼされた、`@theme` トークンを迂回している生の色指定（`black/*` / `white/*`）や低抽象度な任意値・重複ユーティリティ記述を整理し、テーマ一貫性と保守性を高める。

## 要件・仕様

- **直書き色のセマンティックトークン統一**
  - [src/index.css](../../../src/index.css) に定義済みの `th-hover-tint` / `th-tint-border` 等を活用し、`src/components/` 配下に残っている `hover:bg-black/6`・`hover:bg-black/5` を `hover:bg-th-hover-tint`（または `hover:bg-th-surface-hover`）へ、`border-black/10 dark:border-white/10` を `border-th-tint-border` へ置き換える。
  - モーダル背景の暗幕（`bg-black/50` / `bg-black/80` 等）などテーマ非依存で意図的なものを除き、チップ背景・スケルトン背景等に必要なトークンが不足している場合は [src/index.css](../../../src/index.css) の `@theme` へ追加して統一する。
- **任意値・重複ユーティリティの整理**
  - 頻出する任意値（`backdrop-blur-[1px]` / `[2px]` 等）や長大な重複クラス列について、Tailwind 標準スケールやテーマトークン・共通 UI プリミティブへ寄せられる箇所を整理する。

## 完了条件

- `src/components/` 配下のテーマ依存箇所において、`@theme` トークンを迂回する `black/*` / `white/*` の直書きが解消されていること。
- ライト／ダーク／カスタム各テーマで見た目の破綻やコントラスト低下がないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
