# IconButton の danger 色を他の削除アクションと統一

- **想定区分（目安）**: PATCH

## 概要

`IconButton` の `variant="danger"` の通常色を危険色に変更し、カード編集モーダルをはじめとする削除アイコンボタンの見た目を他の Delete アクションと統一する。

## 現状と課題

- `src/components/ui/IconButton.tsx` の `variant="danger"` は通常時 `text-th-text-muted` で、ホバー時のみ `hover:bg-th-danger-soft hover:text-th-danger` になっている。
- 一方、`SingleCardActionFabs.tsx` や `BulkActionBar.tsx` のゴミ箱ボタンは通常時から `text-th-danger!`、`ContextMenu.tsx` の `variant="danger"` や `ActionButton.tsx` の `danger` / `danger-soft` も通常時から危険色を使っている。
- `IconButton` の `variant="danger"` 利用箇所は以下3箇所で、いずれもゴミ箱アイコンの削除操作。
  - `src/components/modal/CardWriteHeader.tsx`（Delete card）
  - `src/components/modal/DeckModal.tsx`（Delete deck）
  - `src/components/modal/WorkspaceModal.tsx`（Delete workspace）

## 対応方針

- `src/components/ui/IconButton.tsx` の `variant="danger"` を通常時から危険色（`text-th-danger` 系）にする。
- 関連する3モーダルでのホバー・無効状態（`disabled`）の見え方とコントラストを確認する。
