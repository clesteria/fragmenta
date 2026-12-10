# サイドバー・フォーカスビュー等の領域内フォーカス操作系の整備

> [!NOTE]
> Gamepad API アダプタ基盤については [gamepad_main_navigation.md](./gamepad_main_navigation.md)、領域間フォーカス移動および固有操作・ヒント UI の統合については [cross_region_focus_and_gamepad_integration.md](./cross_region_focus_and_gamepad_integration.md) を参照。本項目は各領域内の操作モデル定義・実装を対象とするため、[gamepad_main_navigation.md](./gamepad_main_navigation.md) とは独立して実施順を問わず着手できる。

## 概要

領域間フォーカス移動の前提として、メインカラム以外の各領域・パーツ（サイドバー、連結フォーカスビュー、上部バー／一括操作バー等）について、領域内でカーソルがどう移動し、どの操作（選択・除外・折りたたみ・スクロール等）を行うかの操作系を設計・実装する。

## 現状と課題

- [logicalFocus.ts](../../../src/hooks/logicalFocus.ts) の `FocusRegion` 型には `'main' | 'sidebar' | 'topBar' | 'bulkBar'` が定義されているものの、実際の論理フォーカスと操作系が実装されているのは `'main'` のみである。
- 各パーツは `main`（2D 空間座標＋`confirm` / `toggleSelect`）と操作モデルが大きく異なる：
  - [Sidebar.tsx](../../../src/components/layout/Sidebar.tsx): ワークスペースの単一選択、セクション折りたたみ、デッキ・クイックフィルタ・タグの 3 状態（含む／除外／解除）やタグ管理モードなど、1 項目に対して複数のアクションが存在する。
  - [NoteChainFocusModal.tsx](../../../src/components/modal/NoteChainFocusModal.tsx): 連結された付箋ノード間の移動やスクロール、メニュー操作など、モーダル内でのカーソル／フォーカス移動ルールが未整備である。
  - [TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx) / [BulkActionBar.tsx](../../../src/components/layout/BulkActionBar.tsx): 動的に増減するボタン群をカーソル移動対象とするか、既存ショートカット・トリガー＋ボタン等の直接呼び出しに寄せるかの方針が未確定である。
- 各領域の論理フォーカス枠を UI 上でどう表現し、ブラウザ標準の `:focus-visible` とどう共存させるかも整理する必要がある。

## 対応方針

- **領域ごとのアクションモデルと移動ルールの決定**:
  - **サイドバー**: ワークスペース・デッキ・クイックフィルタ・タグの移動順と、「含む」「除外」「折りたたみ」「新規作成／編集」を既存の `LogicalFocusAction` で捌くか領域向けアクションを追加するかを定義する。
  - **フォーカスビュー**: ノード間移動・スクロール・閉じる等のキーボード／論理フォーカス操作を整備する。
  - **バー系（`topBar` / `bulkBar`）**: カーソル移動対象に含める範囲と、単キー／修飾操作で代替する範囲を切り分ける。
- **領域内カーソル UI と純粋ロジックの実装**:
  - 必要に応じてパーツ単位（例：フォーカスビュー内のみ、サイドバー内のみ）で段階的にタスク化し、各領域内で完結して動作するカーソル移動・視覚ハイライト・テストを整備する。
- **領域間遷移の切り離し**:
  - 領域を跨ぐ移動トリガーや復帰位置管理は本項目では実装せず、各領域内の操作系が揃った段階で [cross_region_focus_and_gamepad_integration.md](./cross_region_focus_and_gamepad_integration.md) 側で統合する。
