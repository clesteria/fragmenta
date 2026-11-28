# 未保存変更の破棄確認フロー（isDirty ガード）の共通フック化

> [!NOTE]
> モーダル共通基盤の整備（[02_modal_base_and_escape_stack.md](../../tasks/phase13/02_modal_base_and_escape_stack.md)）完了後の再検討の結果、見送り（`rejected`）と判断した。

## 概要

編集系モーダルにおける「変更あり（`isDirty`）時に閉じる操作を行うと `ConfirmDialog` で破棄確認を出す」フローを共通フック（例: `useUnsavedDiscardConfirm`）として切り出す案。

## 不採用の理由・懸念

- **Task 02 による実質重複の解消**:
  - `useModalEscape` の導入により、各モーダルに個別実装されていた `isConfirmingDiscard` / `pendingDiscardAction` による手書き `Escape` ガードがすべて撤去された。
  - その結果、`WorkspaceEditModal.tsx`・`NoteSortOrderModal.tsx`・`DeckModal.tsx`・`SettingsModal.tsx` の 4 箇所に残った処理は、各ファイル 10 行弱の `isConfirmingDiscard` フラグと `attemptClose` のみとなった。
- **固有仕様との結合度・過剰抽象化**:
  - `ConfirmDialog` に渡すタイトル・説明文・ボタンラベルはモーダルごとに異なり、単純なフック化では JSX 側の記述量があまり減らない。
  - `NoteDetailModal.tsx` は「閉じる」だけでなく「別の関連ノートへ切り替える」「後続ノートを新規作成する」遷移にも破棄確認（`pendingDiscardAction`）を挟む固有設計であり、他 4 モーダルと統一した抽象に乗せるとかえって複雑化する。
- **結論**:
  - 現時点のコードベース規模では各モーダルに個別に持たせる方が見通しが良く、共通フック化は過剰抽象化になるため採用しない。
