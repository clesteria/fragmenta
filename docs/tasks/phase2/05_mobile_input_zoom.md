# Task 05: モバイル入力フォーカス時の自動ズーム抑止

## 目的

スマートフォン（iOS Safari 等）で本文・検索・タグ等の入力欄にフォーカスした際、ブラウザの仕様で画面が勝手に拡大・寄りすぎてしまう現象を抑止し、モバイルでの入力体験を快適にする。

## 要件・仕様

- **入力要素のフォントサイズ調整**
  - モバイル幅（例: `768px` 未満 / Tailwind のデフォルト〜`md:` 未満）におけるすべての `<input>`・`<textarea>`・`<select>` の `font-size` を **`16px` 以上**（`text-base md:text-sm` 等、またはグローバル CSS の `@media` ルール）に設定する。
  - PC 幅（`md:` 以上）では従来のコンパクトな文字サイズ（`14px` / `12px` 等）を維持する。
- **対象箇所**
  - `NoteDetailModal` の本文 `textarea`・タグ入力 `input`・連結検索 `input`
  - `BreadcrumbBar` のキーワード検索 `input`
  - `SidebarWorkspaceSection` のワークスペース `select`
  - `WorkspaceModal` / `ByosSettingsModal` / `BulkActionBar` / `MasonryGrid` 内の各フォーム入力要素

## エッジケース・制約

- `index.html` の `viewport` メタタグに `user-scalable=no` や `maximum-scale=1.0` を設定する方法は、ユーザーの手動ピンチズームまで禁止してしまうため採用しないこと。

## 完了条件

- モバイル幅表示においてすべての入力系要素が `16px` 以上で描画され、フォーカス時の自動ズームが発生しないこと。
- 手動でのピンチズーム操作は引き続き可能であること。
