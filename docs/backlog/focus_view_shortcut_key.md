# 付箋選択中の f キーによるフォーカスビュー移行ショートカット

> [!NOTE]
> 付箋カード長押しによるフォーカスビュー移行の廃止については [remove_note_card_long_press.md](./remove_note_card_long_press.md) を参照。

## 概要

PC 操作において、付箋を選択した状態で `f` キーを押下するとフォーカスビューへ移行できるキーボードショートカットを追加する。

## 現状と課題

- [useGlobalShortcuts.ts](../../src/hooks/useGlobalShortcuts.ts) には選択中付箋の編集（`onEditSelectedNote` / `canEditSelected`）などのショートカットがあるが、フォーカスビューを開くショートカットが存在しない。
- 一覧からの長押しによるフォーカスビュー移行を廃止する場合、PC でキーボード操作から直接フォーカスビューへ移行する手段が不足する。

## 対応方針

- [useGlobalShortcuts.ts](../../src/hooks/useGlobalShortcuts.ts) および [App.tsx](../../src/App.tsx) に `f` キーのハンドラ（単一選択中など FAB のフォーカス操作が有効な条件に合わせる）を追加する。
- [ShortcutHelpModal.tsx](../../src/components/modal/ShortcutHelpModal.tsx) のショートカット一覧へ `f` キーの説明を追記する。
- [useGlobalShortcuts.test.ts](../../src/hooks/useGlobalShortcuts.test.ts) に `f` キーの動作および入力欄フォーカス時などの抑止条件に関する単体テストを追加する。
