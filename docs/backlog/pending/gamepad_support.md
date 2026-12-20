# Gamepad API 対応（入力アダプタ基盤・ボタン割り当て・ヒント UI 差し替え）

> [!NOTE]
> 操作の抽象アクション拡張・領域離脱／復帰時のカーソル位置記憶・各領域の操作モデルは [04_logical_focus_action_and_region_memory.md](../../tasks/v1.5.0/04_logical_focus_action_and_region_memory.md) 〜 [07_related_cards_cursor_navigation.md](../../tasks/v1.5.0/07_related_cards_cursor_navigation.md) 側で先に整備する方針としている。本項目はそれらの上に乗るゲームパッド固有層をまとめて扱う（旧 `gamepad_main_navigation.md` と `cross_region_focus_and_gamepad_integration.md` を統合）。

## 概要

Gamepad API（`navigator.getGamepads()`）の入力アダプタ基盤を構築し、[v1.5.0](../../tasks/v1.5.0/04_logical_focus_action_and_region_memory.md) で整備する抽象アクション・領域移動モデルへボタンアサインを接続する。あわせて、直近入力デバイスに応じた [KeyHintBadge.tsx](../../../src/components/ui/KeyHintBadge.tsx) のボタン表記差し替えを実装する。

## 検討メモ・課題

- **保留理由**:
  - 先行してキーボード側の機能別ショートカット再編・`LogicalFocusAction` 拡張・領域別位置記憶を進めるため、ゲームパッド固有の実装・実機検証は後続とする。
- **実装時の対象範囲（再着手時に整理する項目）**:
  - **Gamepad API アダプタ基盤**: `navigator.getGamepads()` のポーリング（`requestAnimationFrame` 等）、接続／切断管理、入力状態の差分（エッジ）検出、アナログスティックのデッドゾーン、長押しキーリピート制御（純粋ロジックとフックに分離し単体テストを整備）。
  - **ボタン割り当て**: 十字キー／左スティック、決定・選択・戻る、ショルダーボタンでの領域・ワークスペース切替、修飾ボタン＋ABXY 等による FAB・メニュー操作の接続。
  - **入力系・補助モーダル表示時の境界**: テキスト入力（編集モーダル・検索入力）、確認ダイアログ、Lightbox 等が開いている間にどの入力を無効化し、`cancel`（戻る）のみ許可するかのルール確定。
  - **ヒント UI 差し替え**: 現在 CSS メディアクエリのみで表示制御されている [KeyHintBadge.tsx](../../../src/components/ui/KeyHintBadge.tsx) を、直近入力デバイス（キーボード vs ゲームパッド）に応じてボタンアサイン表記へ差し替える仕組みと [ShortcutHelpModal.tsx](../../../src/components/modal/ShortcutHelpModal.tsx) の更新。
- **再検討の条件**:
  - `v1.5.0` のタスク（[04_logical_focus_action_and_region_memory.md](../../tasks/v1.5.0/04_logical_focus_action_and_region_memory.md) 〜 [07_related_cards_cursor_navigation.md](../../tasks/v1.5.0/07_related_cards_cursor_navigation.md)）の実装が完了し、ゲームパッド実機での操作需要が高まったタイミング。
