# 付箋モーダルの画像添付エリア全体のクリック対応

## 概要

付箋の新規作成・編集モーダルにおいて、画像未添付時のドラッグ＆ドロップ領域内のどこをクリックしても画像選択ダイアログが開くようにする。

## 現状と課題

- [src/components/modal/NoteImageSection.tsx](../../src/components/modal/NoteImageSection.tsx) の画像未添付時 UI では、点線枠の `div` 全体が `onDragOver` / `onDrop` の対象になっている一方、クリックで `fileInputRef.current?.click()` を呼ぶのは内側の `<button>`（「画像を選択」）のみになっている。
- 点線枠内の余白や案内テキストをクリックしても反応しないため、見た目の操作可能領域と実際のクリック判定が一致していない。

## 対応方針

- `<button>` の入れ子を避けつつ、点線枠のドロップゾーン自体を `<button type="button">` として実装し、内側の「画像を選択」表示は `<span>` 等の非インタラクティブ要素に変更する。
- `disabled={isProcessingImage || isSaving}` やフォーカスリング、キーボード操作（Enter / Space）がドロップゾーン全体で正しく機能するようにする。
