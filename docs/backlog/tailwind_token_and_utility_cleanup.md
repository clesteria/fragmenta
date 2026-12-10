# Tailwind テーマトークン・ユーティリティ記述の整理

- **想定区分（目安）**: PATCH

## 概要

過去の整理タスク（[03_tailwind_readability_cleanup.md](../tasks/v0/phase28/03_tailwind_readability_cleanup.md)）で取りこぼされた、`@theme` トークンを迂回している生の色指定（`black/*` / `white/*`）や低抽象度な任意値・重複ユーティリティ記述を整理し、テーマ一貫性と保守性を高める。

## 現状と課題

- [src/index.css](../../src/index.css) に `th-hover-tint` や `th-tint-border` 等のセマンティックトークンが定義されているにもかかわらず、`src/components/` 配下に `hover:bg-black/5`・`hover:bg-black/6 dark:hover:bg-white/8`・`border-black/10 dark:border-white/10` といった直書きの半透明色が多数残っている（`bg-black/`・`border-black/`・`bg-white/`・`border-white/` 関連だけでも 50 箇所以上）。
- トークン化されていない薄い背景色（`bg-black/6 dark:bg-th-surface/6` 等）や、`backdrop-blur-[2px]`・`backdrop-blur-[1px]` 等の任意値、各所に個別記述された長い `transition-[...]` クラス列が混在している。

## 対応方針

- **直書き色のセマンティックトークン統一**:
  - `hover:bg-black/6` / `hover:bg-black/5` 等を `hover:bg-th-hover-tint`（または `hover:bg-th-surface-hover`）へ、`border-black/10 dark:border-white/10` を `border-th-tint-border` へ置き換える。
  - モーダル背景の暗幕（`bg-black/50` / `bg-black/80` 等）などテーマ非依存で意図的なものを除き、チップ背景・スケルトン背景等に必要なトークンが不足している場合は [src/index.css](../../src/index.css) の `@theme` へ追加して統一する。
- **任意値・重複ユーティリティの整理**:
  - 頻出する任意値（`backdrop-blur-[1px]` / `[2px]` 等）や長大な重複クラス列について、Tailwind 標準スケールやテーマトークン・共通 UI プリミティブへ寄せられる箇所を整理する。
- **検証**:
  - ライト／ダーク／カスタム各テーマで見た目の破綻やコントラスト低下がないことを目視・スクリーンショット等で確認し、`npm test` / `npm run lint` / `npm run build` をパスさせる。
