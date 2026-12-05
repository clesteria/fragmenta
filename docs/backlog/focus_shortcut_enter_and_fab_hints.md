# フォーカス起動ショートカットの Enter 統一と FAB ワンキー表記

> [!NOTE]
> 関連項目: [focus_navigation_and_gamepad_support.md](./focus_navigation_and_gamepad_support.md), [note_click_focus_and_modifier_selection.md](./note_click_focus_and_modifier_selection.md)

## 概要

連結フォーカスビューの起動ショートカットを `f` から `Enter` へ統一し、あわせて [BulkActionBar.tsx](../../src/components/layout/BulkActionBar.tsx) のキーアサインヒントで既存のワンキーショートカットを持つボタンにはそのキー名（`Enter` / `e` / `Esc`）を表示して数字アサインから除外する。

## 現状と課題

- 1 件選択時のフォーカスビュー起動は `f`（[useGlobalShortcuts.ts](../../src/hooks/useGlobalShortcuts.ts)）、グリッドカーソル表示中の起動は `Enter`（[App.tsx](../../src/App.tsx) の `handleLogicalFocusAction`）と操作系統が二系統に分かれている。
- `BulkActionBar.tsx` では既存のワンキーショートカットを持つボタン（単体時「編集」の `e`、複数時「選択解除」の `Esc`）にも数字キー（`6` や `1`）が重複して割り当てられ、ヒントバッジ上も数字のみが表示されている。

## 対応方針

- **フォーカスビュー起動の `Enter` 統一と `f` 廃止**:
  - `useGlobalShortcuts.ts` から `f`（`onFocusSelectedNote`）を削除する。
  - `Enter`（非インタラクティブ要素上）の挙動を「カーソル表示中ならカーソル位置の付箋を開く。カーソル非表示中かつ 1 件のみ選択中（`singleSelectedNote !== null`）ならその付箋を開く」へ統合する。
- **FAB ヒントバッジのワンキー表記と番号スキップ**:
  - `BulkActionBar.tsx` で、既存のワンキーショートカットに対応するボタンには固定ヒントラベルを表示し、数字キー（`1`〜）の連番アサインを飛ばす：
    - 単体選択時: フォーカスビュー（`Enter`）、編集（`e`）を固定表記とし、残りのボタンへ `1`〜`4` を割り当てる。
    - 複数選択時: 選択解除（`Esc`）を固定表記とし、残りのボタンへ `1`〜`5` を割り当てる。
- **ドキュメント・ヘルプ・テストの同期**:
  - [ShortcutHelpModal.tsx](../../src/components/modal/ShortcutHelpModal.tsx)、[useGlobalShortcuts.test.ts](../../src/hooks/useGlobalShortcuts.test.ts)、[design_spec.md](../design_spec.md)、[sampleData.ts](../../src/repositories/sampleData.ts) を更新する。
