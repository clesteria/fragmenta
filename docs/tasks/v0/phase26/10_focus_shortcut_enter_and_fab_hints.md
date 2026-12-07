# Task 10: フォーカス起動ショートカットの Enter 統一と FAB ワンキー表記

## 目的

連結フォーカスビューの起動ショートカットを `f` から `Enter` へ統一し、あわせて [BulkActionBar.tsx](../../../../src/components/layout/BulkActionBar.tsx) のキーアサインヒントで既存のワンキーショートカットを持つボタンにはそのキー名（`Enter` / `e` / `Esc`）を表示して数字アサインから除外する。

## 要件・仕様

- **フォーカスビュー起動の `Enter` 統一と `f` 廃止**
  - [useGlobalShortcuts.ts](../../../../src/hooks/useGlobalShortcuts.ts) から `f`（`onFocusSelectedNote`）を削除する。
  - [App.tsx](../../../../src/App.tsx) の `Enter`（非インタラクティブ要素上）の挙動を「カーソル表示中ならカーソル位置の付箋を開く。カーソル非表示中かつ 1 件のみ選択中（`singleSelectedNote !== null`）ならその付箋を開く」へ統合する。
- **FAB ヒントバッジのワンキー表記と番号スキップ**
  - `BulkActionBar.tsx` で、既存のワンキーショートカットに対応するボタンには固定ヒントラベルを表示し、数字キー（`1`〜）の連番アサインを飛ばす。
    - 単体選択時: フォーカスビュー（`Enter`、バッジ上は視認性の高い折り返し矢印記号 `CornerDownLeft`）、編集（`e`）を固定表記とし、残りのボタンへ `1`〜`4` を割り当てる。
    - 複数選択時: 選択解除（`Esc`）を固定表記とし、残りのボタンへ `1`〜`5` を割り当てる。
- **ドキュメント・ヘルプ・テストの同期**
  - [ShortcutHelpModal.tsx](../../../../src/components/modal/ShortcutHelpModal.tsx)、[useGlobalShortcuts.test.ts](../../../../src/hooks/useGlobalShortcuts.test.ts)、[design_spec.md](../../../design_spec.md)、[sampleData.ts](../../../../src/repositories/sampleData.ts) を更新する。

## 完了条件

- `f` キーが無効化され、`Enter` でカーソル位置または単一選択中の付箋のフォーカスビューが起動すること。
- `BulkActionBar` のヒントバッジおよび数字キー割り当てが仕様通り動作すること。
- `npm test` および `npm run build` がパスすること。
