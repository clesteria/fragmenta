# 領域間フォーカス移動の拡張とゲームパッド固有操作の統合

> [!NOTE]
> 先行して独立実施可能な要素として、メインカラム向けの Gamepad API アダプタ基盤は [gamepad_main_navigation.md](./gamepad_main_navigation.md)、サイドバー・フォーカスビュー等の領域内操作系整備は [region_focus_controls.md](./region_focus_controls.md) へ切り出している（両者の着手順序は固定しない）。本項目はそれらの基盤・操作系が揃った段階での統合範囲を扱う。

## 概要

各領域内の論理フォーカス操作系と Gamepad API 基盤を踏まえ、メインカラム・サイドバー・バー類・モーダル間を跨ぐ領域間フォーカス移動と、ゲームパッド固有ショートカットおよびキーヒント UI 差し替えを統合実装する。

## 現状と課題

- 領域内の操作系（[region_focus_controls.md](./region_focus_controls.md)）と Gamepad API 入力基盤（[gamepad_main_navigation.md](./gamepad_main_navigation.md)）を繋ぎ、アプリ全体を一貫して操作できるようにする領域遷移・統合層が未定義である。
- サイドバー・メインカラム・上部バー・モーダル間を行き来する際の遷移トリガー、領域ごとの最後尾／選択中項目の記憶と復帰位置管理、標準 DOM フォーカス（`Tab`）との棲み分けを決める必要がある。
- [KeyHintBadge.tsx](../../../src/components/ui/KeyHintBadge.tsx) は現在 CSS メディアクエリ（`[@media(hover:hover)_and_(pointer:fine)]`）のみで表示制御されており、直近入力デバイス（キーボード vs ゲームパッド）に応じたボタン表記差し替えの仕組みがない。

## 対応方針

- **領域間フォーカス移動・復帰の統合**:
  - `logicalFocus.region` を跨ぐ遷移アクション（`Tab`、ショルダーボタン、領域端移動など）と、領域離脱・復帰時のフォーカス位置記憶およびモーダル開閉時の復帰制御を実装する。
- **ゲームパッド固有操作とヒント UI の統合**:
  - ショルダーボタンでの領域・ワークスペース切替や、RT 等のファンクションキー＋ABXY による `BulkActionBar` 操作呼び出しなど、既存キーボードショートカットと競合しない範囲でゲームパッド固有操作を統合する。
  - 直近入力デバイスに応じて [KeyHintBadge.tsx](../../../src/components/ui/KeyHintBadge.tsx) のラベルをボタンアサイン表記へ差し替え、[ShortcutHelpModal.tsx](../../../src/components/modal/ShortcutHelpModal.tsx) や設計書へ反映する。
