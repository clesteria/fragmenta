# Task 02: カードの枠線・ダークテーマ通常時シャドウ・余白の調整

## 目的

カードの左カラーラベル以外の枠線をメインカラム背景色（`--th-bg`）へ変更して Depth Stack との境界を明瞭にし、ダークテーマ通常時のシャドウ視認性と `py-[11px] pr-[11px]` の標準スケール寄せをあわせて調整・確認する。

## 要件・仕様

- **枠線色の変更（[cardColors.ts](../../../src/components/cardColors.ts), [index.css](../../../src/index.css)）**
  - `BASE_CARD_CLASS` を `bg-th-surface border-th-border-strong border-l-[6px]` から `bg-th-surface border-th-bg border-l-[6px]` へ変更する。
  - Depth Stack 背面レイヤー（`src/index.css` の `.card-stack-layer-1` / `.card-stack-layer-2`）の `border-color` も `var(--th-border-strong)` から `var(--th-bg)` へ変更し、カード本体と Depth Stack の境界に逆方向の 1px の溝を入れる。
- **ダークテーマ通常時シャドウの調整と `@theme` トークン化（[CardItem.tsx](../../../src/components/masonry/CardItem.tsx), [index.css](../../../src/index.css)）**
  - カード背面レイヤーにダークテーマ通常時の弱いドロップシャドウ（仮値: `dark:shadow-[0_2px_6px_-1px_rgba(0,0,0,0.4)]`）を追加し、ライト／ダーク両テーマで実画面確認する。
  - 強度 FIX 後、同タスク内で通常時・ホバー時のシャドウを `src/index.css` の `@theme` トークン（ライト／ダークのカスタム変数含む）へまとめて抽象化する。
- **余白の標準スケール寄せ（[CardItem.tsx](../../../src/components/masonry/CardItem.tsx)）**
  - `py-[11px] pr-[11px]` をまず `py-2.5 pr-2.5` に寄せて実画面で余白感を確認する。
  - 左側は `border-l-[6px]` の 6px があるため、`p-2.5` 一括ではなく `pl-4` を維持する（`py-2.5 pr-2.5 pl-4`）。

## 完了条件

- ライト／ダーク両テーマで、カード上・右・下の枠線がメインカラム背景色（`--th-bg`）になり、Depth Stack との境界に 1px の溝が視認できること。
- ダークテーマ通常時のドロップシャドウがホバー時より弱い強さで視認できること。
- `py-2.5 pr-2.5 pl-4` の余白感を確認し、そのまま採用するか戻すかが確定していること。
- `npm test` および `npm run build` がパスすること。
