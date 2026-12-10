# Task 01: Tailwind テーマトークン・ユーティリティ記述の整理

## 目的

過去の整理タスク（[03_tailwind_readability_cleanup.md](../v0/phase28/03_tailwind_readability_cleanup.md)）で取りこぼされた、`@theme` トークンを迂回している生の色指定（`black/*` / `white/*`）や低抽象度な任意値・重複ユーティリティ記述を整理し、テーマ一貫性と保守性を高める。

## 要件・仕様

- **直書き色のセマンティックトークン統一**
  - [src/index.css](../../../src/index.css) に定義済みの `th-hover-tint` / `th-tint-border` / `th-surface-hover` 等を活用し、`src/components/` 配下に残っている `hover:bg-black/6`・`hover:bg-black/5` を `hover:bg-th-hover-tint`（不透明サーフェス上のホバーやスケルトン等は `th-surface-hover`）へ、`border-black/10 dark:border-white/10` を `border-th-tint-border` へ置き換える。
  - 下地を透かすチップ背景等に必要なトークンが不足している場合は [src/index.css](../../../src/index.css) の `@theme` へ追加して統一する。
  - 暗幕以外の固定色（ライトボックス上のボタンの白系・黒系指定や、危険色上の白文字等）は、`th-dock-*` や `th-on-danger` 等への `@theme` 化を検討・整理する。
- **暗幕・任意値・重複ユーティリティの整理**
  - モーダル・ドロワー・ライトボックス等の背景暗幕（純黒の半透明オーバーレイ）はテーマ非依存の固定色として `@theme` 化せず除外し、濃度を `bg-black/50`（通常モーダル・モバイルサイドバー・関連付箋シート・`ModalLoadingFallback`）と `bg-black/80`（ライトボックス・フォーカスビュー）の 2 段階へ統合する。
  - `backdrop-blur-[1px]` / `[2px]` は `backdrop-blur-xs`（4px）へ寄せるとぼかしが強くなり見た目が変化するため、元の弱いぼかしを維持する箇所は任意値を残しつつ、その他の長大な重複クラス列や共通 UI プリミティブへ寄せられる箇所を整理する。

## 完了条件

- `src/components/` 配下のテーマ依存箇所において、`@theme` トークンを迂回する `black/*` / `white/*` の直書きが解消されていること。
- ライト／ダーク／カスタム各テーマで見た目の破綻やコントラスト低下がないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
