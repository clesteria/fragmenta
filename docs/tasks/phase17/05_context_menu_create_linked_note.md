# Task 05: 付箋コンテキストメニューへの「連結先作成」追加

## 目的

付箋一覧から詳細モーダルを開かずにそのまま続きの付箋を連結作成できるよう、付箋カードのコンテキストメニューに「連結先作成」アクションを追加する。

## 要件・仕様

- **コンテキストメニュー項目の追加**
  - `src/components/masonry/NoteCard.tsx` のコンテキストメニューに「連結先作成」メニュー項目を追加する（閲覧専用モード `isReadOnly` 時は非表示）。
  - `src/components/masonry/NoteChainUnit.tsx` および `src/components/masonry/MasonryGrid.tsx` 経由で `onCreateLinkedNote?: (note: Note) => void` を受け渡す。
- **直系連結先としての作成動線**
  - `src/App.tsx` において、メニュー選択時に `setModalState({ mode: 'create', parentNote: note })` を呼び出し、対象の付箋を親（`parentNote`）とした新規作成モーダルを開く。
  - 対象付箋に既に他の連結先（`next_note_ids`）が存在する場合でも、その付箋の直系の連結先として新規作成・連結（`commitCreateLinkedNote`）する。

## 完了条件

- 編集可能時に付箋のコンテキストメニューから「連結先作成」を選択でき、選択した付箋を親とした作成モーダルが開くこと。
- 作成確定時に選択した付箋の直系の連結先として保存されること。
- 閲覧専用モードでは「連結先作成」が表示されないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
