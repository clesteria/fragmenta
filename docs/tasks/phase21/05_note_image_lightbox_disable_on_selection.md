# Task 05: 付箋選択状態中の画像サムネイルクリック・ホバー拡大の抑止

## 目的

付箋が 1 件以上選択されている状態（単数・複数問わず）において、一覧カード上の添付画像サムネイルをクリックしてもライトボックスを開かず、ホバー時の画像拡大アニメーションも抑止することで誤操作を防ぐ。

## 要件・仕様

- **選択状態判定の伝播（[src/App.tsx](../../../src/App.tsx), [src/components/masonry/MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx), [src/components/masonry/NoteCard.tsx](../../../src/components/masonry/NoteCard.tsx)）**
  - `selectedNoteIds.length > 0`（1 件以上選択されている選択モード中）であることを `MasonryGrid` 経由で `NoteCard` へ伝える（または `onImageClick` の抑止と合わせてフラグを渡す）。
- **画像サムネイルのインタラクション抑止（`NoteCard.tsx`）**
  - 選択状態中は、画像サムネイルを `<button>` ではなく `<div>` 等で描画し、クリック／タップイベントが親 `<article>` の `onClick`（付箋の選択／解除トグル）へ伝播するようにする。
  - 選択状態中は `hover:scale-[1.02]` および `title="クリックして画像を拡大表示"` 等のクリック誘導表示を抑止する。
  - 未選択状態（`selectedNoteIds.length === 0`）および閲覧専用モード・フォーカスビュー内では従来通り画像クリックでライトボックスが開くこと。

## 完了条件

- 1 件以上の付箋が選択されている間は、どの付箋カードの画像サムネイルをクリック・タップしてもライトボックスが開かず、その付箋の選択／解除として動作すること。
- 選択状態中は画像サムネイルのホバー拡大アニメーションが発生しないこと。
- 未選択状態では従来通りサムネイルクリックでライトボックスが開くこと。
- `npm test` および `npm run build` がパスすること。
