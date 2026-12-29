# Task 02: フォーカスビューの操作 UI をカード直下の横並びバーへ変更する

## 目的

フォーカスビュー（PC・モバイル双方）で右下に縦積みフロートしている操作 FAB 群を廃止し、メインカード直下に枠なしの専用領域を確保して、同じ大きさの丸ボタンを横並び・右寄せで配置することで、長文カードで本文と操作 UI が重なる問題を解消する。

## 要件・仕様

- **操作領域の配置とレイアウト**
  - [src/components/modal/CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx) の右下フロート操作群（`absolute right-6 bottom-6 z-30`）を廃止し、メインカード直下に枠なしの専用操作領域を設ける。
  - 現在の縦積みの並び（上から下）をそのまま左から右へ並べ、右寄せにする。
  - 横並びバーでは全ボタンのサイズを揃える（`h-10 w-10`）。Edit ボタンの強調は既存の `border-2 border-th-accent` / `text-th-accent-text` 等の色・枠線で維持する。
- **PC / モバイル共通の配置方針**
  - **モバイル縦 1 列**: 下流カード（`nextNotes`）があるときは、左端の垂直バス配線と共存させて操作ボタンを右寄せ配置する。フォーカスビューでの最大ボタン数は 5 個（`Related` / `Share` / `Create linked card` / `Copy` / `Edit`、`gap-2` で計 232px）のため、320px 幅・外側 `px-3` でも左端配線と干渉せず収まる。垂直主幹ワイヤーは操作バー領域の左端を通ってメインカード下端の接続起点から下流リストまで途切れず繋ぐ。
  - **PC 3 カラム**: 中央スクロール領域（`data-focus-scroll="center"`）の内側、メインカード直下へ配置してモバイルと体験を揃える。ワイヤー座標の算出対象（`centerCardEl`）はカード本体のまま維持する。
  - **バッジ領域とボタン間隔**: キーヒントバッジ（`KeyHintBadge`）や `Related` の件数バッジがボタン外周へはみ出しても見切れないようスクロール領域内に余白を確保し、バッジが常にある前提でボタン同士を等間隔に配置する。
  - **下部余白の見直し**: 右下フロート FAB を廃止するため、FAB との重なり回避を兼ねていたフォーカスビュー下端（モバイル単一列・PC 3 カラムとも）の余白を適切なサイズへ見直す。
- **コンポーネント切り分けと既存互換性**
  - 一覧側（Masonry）の右下フロート FAB（[src/App.tsx](../../../src/App.tsx)）は従来挙動（縦積み・`h-12 w-12` Edit ボタン）を維持する。
  - [src/components/ui/SingleCardActionFabs.tsx](../../../src/components/ui/SingleCardActionFabs.tsx) の props 等でインライン横並びレイアウトを出し分け、FAB の枠から切り離す。
  - 既存の `aria-label`（`Copy share link` / `Create chained card` / `Copy card content` / `Edit card` / `Related cards (...)` / `Go to this card`）を維持し、既存 E2E テストとの互換性を保つ。
  - 既存のショートカットヒント（`KeyHintBadge`）、フォーカスカーソル表示、閲覧専用／共有可否／連結カード選択中（`Go to this card`）の各状態との整合を保つ。

## 完了条件

- PC 3 カラム・モバイル縦 1 列の双方で、操作 UI がメインカード直下に同じサイズの丸ボタン（横並び・右寄せ）で表示され、長文カードでも本文と重ならないこと。
- モバイル縦 1 列で下流カードがあるとき、左端の垂直バス配線と操作バーが干渉せず、メインカード下端から下流リストまで垂直主幹ワイヤーが途切れず繋がること。
- キーヒントバッジや `Related` 件数バッジが見切れず、バッジが常にある前提で等間隔に配置されること。
- 一覧側（Masonry）の右下フロート FAB の挙動・見た目に変化がないこと。
- `npm test` および `npm run build` がパスすること。
- 関連する E2E テスト（`e2e/chain-and-focus.spec.ts` / `e2e/note-permalink.spec.ts` 等、対象範囲）の `--project=blink` がパスすること。
