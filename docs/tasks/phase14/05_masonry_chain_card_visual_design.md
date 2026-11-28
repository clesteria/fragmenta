# Task 05: 一覧画面での連結付箋カード視覚表現の改善

## 目的

一覧（メイソンリーグリッド）上の連結付箋先頭カードについて、Base16 の配色制約下での破綻や縦方向のサイズ不整合を引き起こしていた重なりカード表現を廃止し、連結アイコンと左端カラーバーの二重線表現によって連結状態を明確に示すデザインへ刷新する。

## 要件・仕様

- **左上メタデータ行への連結アイコン追加**
  - `src/components/masonry/NoteCard.tsx` のメタデータ行において、ピン留めアイコン・タグよりも左側（先頭）に連結状態を示すアイコンを追加する。
  - `hasMetadataRow` の判定に `hasLinkedNotes` を含める（`NoteChainFocusModal.tsx` から呼び出す際は `linkedCount` 未指定のため従来通り単独付箋表示を維持する）。
- **左端カラーバーの `solid` / `double` 切り替え**
  - `NoteCard.tsx` および `src/components/noteColors.ts` において、単独付箋は `solid`、連結付箋（`hasLinkedNotes`）は `double` として左端カラーバーのスタイルを切り替える。
- **既存の重なりカード表現の廃止**
  - `NoteCard.tsx`（`renderedCard`）で描画していた背面カード要素およびオフセット（`pr-*` / `pb-*` / `--th-stack-*` 参照）を削除し、単独カードと同一の縦横サイズへ揃える。
  - 不要となった `src/index.css` の `--th-stack-1` / `--th-stack-2` 定義を削除する。
- **実画面でのバランス確認**
  - Light / Dark / Base16 テーマおよび全付箋カラー（`default`〜`gray`）で一覧表示のバランス・視認性を確認し、必要に応じて微調整を行う。

## 完了条件

- 一覧上の連結付箋カードで、重なり背面カードが廃止され、連結アイコン・左端二重線によって連結状態が破綻なく表示されること。
- フォーカスビュー（`NoteChainFocusModal`）内のカードには一覧向けの連結表現が混入しないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
