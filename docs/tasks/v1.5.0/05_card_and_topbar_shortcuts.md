# Task 05: カード操作・上部バー開閉ショートカットの機能別再編

## 目的

FAB 表示順ベースの数字キー（`1`〜`4` / `1`〜`5`）による機能とキーの不一致を解消し、機能別ショートカット体系と上部バー各メニューのキーボード開閉・操作を実装する。

## 要件・仕様

- **前提**
  - [02_remove_pinned_group_and_unify_sort.md](./02_remove_pinned_group_and_unify_sort.md)（単一ソートの上部配置）および [04_logical_focus_action_and_region_memory.md](./04_logical_focus_action_and_region_memory.md)（抽象アクション基盤）が完了していること。
- **カード操作キー（FAB 表示時・単体 / 複数共通）**
  - 既存の数字キー `1`〜`5`（`onTriggerBulkAction`）およびフォーカスビュー（[CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx)）内の数字キー `2`（連結作成）/ `3`（本文コピー）は廃止・削除する。
  - フォーカスビュー内の連結作成（`c`）・本文コピー（`y, y`）の移行時は、`v1.4.3` で導入した `handleStartCreateLinkedNote` 経路を維持して `returnFocusNoteId` による元のフォーカスビューへの復帰を壊さないこと。
  - 各操作の有効／無効は `04` の enable/disable 判定（＝現在表示されている FAB で有効なボタンか）に従う。したがって複数選択中の単体専用操作（`c` / `y, y`）や、単体カーソル時の複数選択専用操作（`g` / `Shift + g` / `h`）は無効となり発火しない。
  - 連結作成: `c`（一覧の連結バンドル切替は `Shift + c` へ変更）
  - 本文コピー: `y, y`（2 回押し）
  - ピン留めトグル: `p`
  - 削除: `Delete` or `Backspace`（`isEditableTarget()` で入力要素外限定、確認ダイアログ／Undo 経由の安全性を維持、`e.preventDefault()` で既定動作抑止）
  - タグ追加 / 削除: `g` / `Shift + g`
  - 色変更: `h`
- **上部バー・グローバル開閉**
  - ワークスペースプルダウン: `Shift + w`（サイドバー閉状態および `workspacesEnabled === false` の単一ワークスペース時は状態を増やさず無効とする）
  - 右上メニュー: `Shift + m`
  - ソートメニュー: `Shift + s`（アクティブ＋プルダウン表示。カスタム並び替えボタンへの `Tab` 往復ループは WCAG 2.1.2 抵触のため実装せず、通常の `Tab` 移動に任せる）
  - 通知一覧（ベルアイコン）: `Shift + b`
  - 開いたメニュー・プルダウン・通知一覧内では `↑` / `↓` で項目移動、`Enter` で決定、`Escape` で閉じる。
- **実装時の注意点**
  - **大文字小文字判定**: [useGlobalShortcuts.ts](../../../src/hooks/useGlobalShortcuts.ts) の `switch (key)` は大文字小文字を区別するため、`Shift + w` / `m` / `s` / `b` / `c` / `g` は `e.shiftKey` または大文字キー判定を揃える。
  - **2 回押し（`y, y`）の状態管理**: 待機タイムアウト（400〜600ms 程度）を設け、タイマーは `onCleanup` で解放する。別キー押下・フォーカス領域移動・オーバーレイ開閉時は待機状態を必ずリセットする。
  - **オーバーレイ表示中のキー制御**: `useGlobalShortcuts` はオーバーレイ表示中に無効化されるため、各メニュー／プルダウン側のコンポーネントで `↑` / `↓` / `Enter` / `Escape` を処理する。
  - **不採用キーの徹底**: `Mod + c`、`Mod + Shift + c`、`Mod + Shift + p`、`t, t`、Prefix キーは採用しない。
- **UI・ヘルプ・テスト同期**
  - [App.tsx](../../../src/App.tsx)・[useGridFocusAndShortcuts.ts](../../../src/hooks/useGridFocusAndShortcuts.ts)・[BulkActionBar.tsx](../../../src/components/layout/BulkActionBar.tsx)・[TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx) を `04` の抽象アクション経由で接続する。
  - `KeyHintBadge` 表記（`yy` 等）および [ShortcutHelpModal.tsx](../../../src/components/modal/ShortcutHelpModal.tsx) を新キー体系へ同期する。
  - `useGlobalShortcuts.test.ts`（`y, y` タイムアウト／リセット、`Shift` 組み合わせ、`Delete` / `Backspace` 入力要素ガード、Read-Only 時の編集系キー無効ガード）および [useGridFocusAndShortcuts.test.ts](../../../src/hooks/useGridFocusAndShortcuts.test.ts)（旧数字キー・旧 `c` キーの更新）と関連 E2E テストを更新する。

## 完了条件

- 単体・複数選択とも同一機能に同一キーが効き、`KeyHintBadge`・`ShortcutHelpModal` と一致していること。
- `Shift + w` / `m` / `s` / `b` で各メニュー・プルダウン・通知一覧が開閉でき、内部を `↑` / `↓` / `Enter` / `Escape` で操作できること。
- `npm test` および `npm run build` がパスすること。
