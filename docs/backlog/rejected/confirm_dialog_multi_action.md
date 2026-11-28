# ConfirmDialog の 3 択以上（汎用アクション配列）対応

> [!NOTE]
> 背景オーバーレイや `Escape` 制御の不統一については、[02_modal_base_and_escape_stack.md](../../tasks/phase13/02_modal_base_and_escape_stack.md) 側で解消する。

## 概要

2 ボタン固定（確定・キャンセル）の `src/components/modal/ConfirmDialog.tsx` を拡張し、3 つ以上の選択肢（汎用 `actions` 配列など）を扱えるようにして、`SettingsModal.tsx` 内の 3 択ダイアログを統合するかを検討する。

## 棄却理由（実装しない背景）

- 現在 3 択の確認ダイアログが必要な箇所は `src/components/modal/SettingsModal.tsx` の「インポートデータの反映先を選択」の 1 箇所のみであり、単一ユースケースのために `ConfirmDialog` を汎用配列 API へ拡張するのは過剰抽象化にあたる。
- `ConfirmDialog` は「破壊的操作や破棄の前に 2 択で確認を求める」という単純な責務・props 設計（`confirmLabel` / `cancelLabel` / `onConfirm` / `onCancel`）を維持する方が可読性と利用側の簡潔さを保てる。
- `SettingsModal.tsx` 側で問題となっていた背景ブラー（`1px` vs `2px`）や `Escape` キー制御の不一致は、`ConfirmDialog` の汎用化ではなくモーダル共通基盤（`02_modal_base_and_escape_stack.md`）の適用によって解消できる。
