# 未保存変更の破棄確認フロー（isDirty ガード）の共通フック化

> [!NOTE]
> モーダル共通基盤の整備（[02_modal_base_and_escape_stack.md](../../tasks/phase13/02_modal_base_and_escape_stack.md)）の後に、残存する重複コストを見て再検討する保留項目。

## 概要

編集系モーダルにおける「変更あり（`isDirty`）時に閉じる操作を行うと `ConfirmDialog` で破棄確認を出す」フローを共通フック（例: `useUnsavedDiscardConfirm`）として切り出すかを検討する。

## 検討メモ・課題

- **保留理由**:
  - `WorkspaceEditModal.tsx`・`NoteSortOrderModal.tsx`・`DeckModal.tsx`・`SettingsModal.tsx`・`NoteDetailModal.tsx` の 5 箇所に類似の `attemptClose` / `isConfirmingDiscard` パターンが存在する。
  - 一方で、`NoteDetailModal.tsx` は「閉じる」だけでなく「別の関連ノートへ切り替える」「後続ノートを新規作成する」際にも同じ破棄確認（`pendingDiscardAction`）を挟むなど、モーダル固有の画面遷移仕様と密接に結びついている。
  - 現時点で無理に汎用フックやモーダル基盤のオプションへ押し込むと、コールバックや型定義が複雑化し過剰抽象化になりやすい。
- **再検討の条件**:
  - `02_modal_base_and_escape_stack.md` による `Escape` 制御・オーバーレイ共通化を完了したうえで、なお単純な 4 モーダル（`WorkspaceEditModal`・`NoteSortOrderModal`・`DeckModal`・`SettingsModal`）のボイラープレートが煩雑に残る場合や、新規に編集モーダルを追加する場合に薄いフックとしての切り出しを再検討する。
