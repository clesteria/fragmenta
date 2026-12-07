# Task 02: ヘッダー・検索条件バーの背景色統一と下端フェード背景

## 目的

トップバー・検索条件バー・メインカラムの背景色を統一して境界ボーダーを廃止し、スクロール境界の視認性を下端のフェードグラデーションで補完する。

## 要件・仕様

- **ヘッダー専用 CSS 定義の分離（[src/index.css](../../../../src/index.css)）**
  - `NoteCard.tsx` 等で流用されている `--th-subbar` / `--th-surface` とは定義を分け、ヘッダー背景用の CSS 変数 `--th-header-bg`（`--th-bg` と同色）およびフェード用クラス `.top-header-fade`（`linear-gradient(to bottom, var(--th-header-bg), transparent)`）を定義する。
- **背景統一・ボーダー削除・検索枠強化（[src/components/layout/TopActionBar.tsx](../../../../src/components/layout/TopActionBar.tsx), [src/components/layout/FilterBreadcrumbBar.tsx](../../../../src/components/layout/FilterBreadcrumbBar.tsx)）**
  - `TopActionBar.tsx` および `FilterBreadcrumbBar.tsx` の背景を `bg-[var(--th-header-bg)]` に統一し、下端 `border-b` を削除する。
  - トップバー背景と同化しないよう、検索ボタン／入力欄のボーダーを `border-2 border-[var(--th-border-strong)]` に強化し、閉じた状態でのアイコン中央揃えのためボタン幅を `w-7` に調整する。
- **下端フェード背景の追従配置（[src/App.tsx](../../../../src/App.tsx)）**
  - `TopActionBar` と `FilterBreadcrumbBar` を `relative z-20 shrink-0 bg-[var(--th-header-bg)]` のラッパーで囲み、その直下（`top-full`）に `.top-header-fade`（`pointer-events-none absolute inset-x-0 top-full h-2`）を配置する。
  - 条件バー非表示時はトップバー直下、条件バー表示時は条件バーの下限位置がフェード開始位置になるようにする。

## 完了条件

- ライト／ダーク双方のテーマでトップバー・検索条件バー・メイン領域の背景色が統一され、検索ボタンの視認性が保たれていること。
- 条件バーの有無に応じてフェードの開始位置が切り替わり、スクロール中の付箋がフェード境界の下へ自然に抜けること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
