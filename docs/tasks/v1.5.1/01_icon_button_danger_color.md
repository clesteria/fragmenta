# Task 01: IconButton の danger 色を他の削除アクションと統一

## 目的

`IconButton` の `variant="danger"` の通常色を危険色に変更し、カード編集モーダルをはじめとする削除アイコンボタンの見た目を他の Delete アクションと統一する。

## 要件・仕様

- **`src/components/ui/IconButton.tsx`**
  - `variant="danger"` を通常時から危険色（`text-th-danger` 系）にする（現状は通常時 `text-th-text-muted`、ホバー時のみ `hover:bg-th-danger-soft hover:text-th-danger`）。
  - ホバー時の背景・文字色、および `disabled` 時の視認性・コントラストを既存トークンに揃える。
- **対象利用箇所の確認**
  - 以下3箇所はいずれもゴミ箱アイコンの削除ボタンであり、色統一の対象とする。
    - `src/components/modal/CardWriteHeader.tsx`（Delete card）
    - `src/components/modal/DeckModal.tsx`（Delete deck）
    - `src/components/modal/WorkspaceModal.tsx`（Delete workspace）

## 完了条件

- 上記3モーダルの削除アイコンボタンが通常時から危険色で表示され、ホバー・`disabled` 状態も含めて視認性が確保されていること。
- `npm test` および `npm run build` がパスすること。
