# Gamepad API アダプタ基盤とメインカラム閲覧操作の対応

> [!NOTE]
> 各パーツ内の論理フォーカス操作系整備については [region_focus_controls.md](./region_focus_controls.md)、領域間フォーカス移動および固有操作・ヒント UI の統合については [cross_region_focus_and_gamepad_integration.md](./cross_region_focus_and_gamepad_integration.md) を参照。本項目はメインカラムの既存 `LogicalFocusAction` を対象とするため、[region_focus_controls.md](./region_focus_controls.md) とは独立して実施順を問わず着手できる。

## 概要

Gamepad API（`navigator.getGamepads()`）の入力アダプタ基盤を構築し、既に実装済みのメインカラム（`main` 領域）の論理フォーカス操作および連結フォーカスビューの基本閲覧操作へ接続する。

## 現状と課題

- [logicalFocus.ts](../../../src/hooks/logicalFocus.ts) には `LogicalFocusAction`（`move` / `confirm` / `cancel` / `toggleSelect`）が定義され、[App.tsx](../../../src/App.tsx) の `handleLogicalFocusAction` でメインカラムのカーソル移動・選択・フォーカスビュー起動・キャンセルが実装されているが、入力元はキーボードショートカット（[useGlobalShortcuts.ts](../../../src/hooks/useGlobalShortcuts.ts)）に限られている。
- Gamepad API を利用するためのポーリング制御（`requestAnimationFrame` 等）、接続／切断管理、入力状態の差分（エッジ）検出、アナログスティックのデッドゾーンおよび長押しキーリピート制御の仕組みが存在しない。
- テキスト入力中や特定のオーバーレイ表示中など、ゲームパッド入力を無効化すべき境界条件の整理が必要である。

## 対応方針

- **Gamepad API アダプタ基盤の実装**:
  - `navigator.getGamepads()` のポーリング・入力差分検出・アナログスティックのデッドゾーン・長押しリピート制御を担うアダプタ（純粋ロジックとフック）を実装し、純粋ロジックの単体テストを整備する。
  - 文字入力を伴う編集画面や検索入力中などは対象外とし、閲覧時のナビゲーションにスコープを限定する。
- **既存メインカラム／フォーカスビュー操作への接続**:
  - 十字キー／左スティックを `move`、決定ボタンを `confirm`、選択ボタンを `toggleSelect`、戻るボタンを `cancel` といった既存の `LogicalFocusAction` へマッピングする。
  - 連結フォーカスビュー（[NoteChainFocusModal.tsx](../../../src/components/modal/NoteChainFocusModal.tsx)）表示中の基本操作（スクロール・閉じる等）を含め、メイン一覧から開いて読んで閉じる一連の閲覧ループをゲームパッドで完結できるようにする。
- **後続への切り離し**:
  - サイドバー・ヘッダ等への領域間フォーカス移動や、ボタンアサインに応じた [KeyHintBadge.tsx](../../../src/components/ui/KeyHintBadge.tsx) の表記差し替え・固有ショートカット（RT＋ABXY 等）は本項目には含めず、後続の統合項目へ分離する。
