# Task 04: 付箋モーダルの画像添付エリア全体のクリック対応

## 目的

付箋の新規作成・編集モーダルにおいて、画像未添付時のドラッグ＆ドロップ領域内のどこをクリックしても画像選択ダイアログが開くようにする。

## 要件・仕様

- **ドロップゾーン全体のクリック対応（[src/components/modal/NoteImageSection.tsx](../../../../src/components/modal/NoteImageSection.tsx)）**
  - `<button>` の入れ子を避けつつ、画像未添付時の点線枠ドロップゾーン自体を `<button type="button">` として実装し、内側の「画像を選択」表示は `<span>` 等の非インタラクティブ要素に変更する。
  - 点線枠内の余白や案内テキスト部分をクリック・タップしても `fileInputRef.current?.click()` が呼ばれるようにする。
  - `disabled={isProcessingImage || isSaving}` の無効状態、フォーカスリング、キーボード操作（Enter / Space）、および既存のドラッグ＆ドロップ動作（`onDragOver` / `onDragLeave` / `onDrop`）が領域全体で正しく機能するようにする。

## 完了条件

- 画像未添付時のドロップゾーン内のどの位置をクリックしてもファイル選択ダイアログが開くこと。
- ドラッグ＆ドロップおよび処理中・保存中の無効状態が従来通り機能すること。
- `npm test` および `npm run build` がパスすること。
