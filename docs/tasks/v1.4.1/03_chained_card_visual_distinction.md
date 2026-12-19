# Task 03: 連結カードの視覚的区別（Depth Stack）

## 目的

一覧上の連結カードについて、`bundleChains` ON の束カードに「後ろに複数枚が畳まれている（束である）」メタファーを Depth Stack で表現する。

## 要件・仕様

- **Depth Stack（上方向への奥行き重なり）の導入（[CardItem.tsx](../../../src/components/masonry/CardItem.tsx) / [index.css](../../../src/index.css)）**
  - 束カード（`linkedCount() > 0`）のみ、背面レイヤーを常に 2 段（`.card-stack-layer-1` / `.card-stack-layer-2`）上方向へ覗かせる Depth Stack を表示する（`bundleChains` OFF 時の `isLinked` のみの単体カードには出さない）。
  - 静止時のサイズ・余白:
    - カード直後（`.card-stack-layer-1`）: 左右余白 `inset-x-[10px]`、上はみ出し `-translate-y-[4px]`、高さ `h-8`。
    - 一番奥（`.card-stack-layer-2`）: 左右余白 `inset-x-[17px]`、上はみ出し `-translate-y-[8px]`、高さ `h-10`。
    - 直上カードとの静止時の接触を防ぐため、束カードの `<article>` に `mt-[8px]` を付与する（ホバー時の最大はみ出し量までは含めない）。
  - 背面レイヤーの階調（ライト／ダーク双方で明度差を確保）:
    - `.card-stack-layer-1`: `color-mix(in srgb, var(--th-surface) 62%, var(--th-text) 38%)`
    - `.card-stack-layer-2`: `color-mix(in srgb, var(--th-surface) 78%, var(--th-text) 22%)`
    - 枠線は双方 `var(--th-border-strong)`。
  - ホバー時は 1 段目を `-translate-y-[12px]`、2 段目を `-translate-y-[24px]` へせり上げ、`<article>` に `hover:z-30` を付与して上のカードに重なるようにする（`prefers-reduced-motion` では遷移・ホバー移動を抑止）。
  - フォーカスビーム（`note-cursor-beam` の `-inset-[2px]`）および選択リング（`ring-2`）より背面に配置し、干渉を避ける。
- **リンクアイコン（`<Link2>`）・`Pin` アイコンの扱い**
  - 既存の表示条件・見た目のまま変更しない。

## 完了条件

- `bundleChains` ON 時の束カード（`linkedCount() > 0`）に 2 段の Depth Stack が表示され、ライト／ダーク双方で識別でき、ホバー時に背面レイヤーがせり上がること。
- `<Link2>` アイコンおよび `Pin` アイコンの表示が従来どおり維持されていること。
- `npm test` および `npm run build` がパスすること。
