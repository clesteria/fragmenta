# キーボードショートカットの機能別再編とフォーカス操作の充実

- **想定区分（目安）**: MINOR

> [!NOTE]
> カード内補助要素の `Tab` フォーカス対象外化は前提の単体改修として [main_column_tab_focus_exclusion.md](./main_column_tab_focus_exclusion.md)（`PATCH`）へ切り出している。
> `Related Cards` 側の表示改修（メイソンリー化・上限 50・無限スクロール）は [related_cards_masonry_and_limit.md](./related_cards_masonry_and_limit.md) を参照。`Related Cards` のカーソル移動は、同タスクで 2 列メイソンリー構造が確定してから着手すると手戻りが起きない。
> ゲームパッド入力アダプタ・ボタン割り当て・ヒント UI 差し替えについては [gamepad_support.md](./pending/gamepad_support.md) を参照。

## 概要

FAB 表示順ベースの数字キー（`1`〜`4` / `1`〜`5`）で生じている機能とキーの不一致を解消するため、OS・ブラウザ標準と競合しない範囲で機能別のショートカット体系へ再編する。あわせて、上部バー操作・サイドバー内カーソル操作・メインカラム↔サイドバーの `Tab` 移動・領域ごとのカーソル位置記憶・`LogicalFocusAction` の抽象アクション拡張・`Related Cards` 内カーソル操作を整備する。

## 現状と課題

- 単体選択時（[App.tsx](../../src/App.tsx) / [useGridFocusAndShortcuts.ts](../../src/hooks/useGridFocusAndShortcuts.ts)）と複数選択時（[BulkActionBar.tsx](../../src/components/layout/BulkActionBar.tsx)）で同じ機能に別番号が振られている（単体: `3` ピン留め / `4` 削除、複数: `4` ピン留め / `5` 削除）。
- ワークスペースプルダウン・右上メニュー・ソートメニュー・通知一覧（ベルアイコン）をキーボードだけで開くショートカットがない。
- [Sidebar.tsx](../../src/components/layout/Sidebar.tsx) 内のカーソル移動・項目アクション、およびメインカラム↔サイドバー間の `Tab` 領域移動が未実装である。
- [logicalFocus.ts](../../src/hooks/logicalFocus.ts) の `LogicalFocusState` は単一スロット（`region` / `itemId` / `isVisible`）のみで、領域離脱・復帰時の直前カーソル位置を記憶できない。
- `LogicalFocusAction` には `move` / `moveToEdge` / `confirm` / `cancel` / `toggleSelect` しかなく、FAB 操作・領域移動・メニュー開閉・サイドバー項目操作が抽象アクション化されていない。
- [CardRelatedSection.tsx](../../src/components/modal/CardRelatedSection.tsx) にはカーソル操作がない（フォーカスビュー本体の [CardChainFocusModal.tsx](../../src/components/modal/CardChainFocusModal.tsx) には実装済み）。

## 対応方針

### 採用しない方針

- Prefix キー（emacs / tmux 方式）は、単体英字キーが十分空いている現状に対して操作数・学習コスト増が過剰なため採用しない。
- `Mod + c`（テキスト選択コピーと競合）、`Mod + Shift + c`（DevTools「要素を検証」と競合）、`Mod + Shift + p`（システム印刷等と競合）は採用しない。
- `t, t` の 2 回押しは既存 `t`（テーマ切替）の応答遅延と誤爆を招くため採用しない。
- ソートメニューとカスタム並び替えボタン間の `Tab` 往復ループ（フォーカストラップ）は WCAG 2.1.2（キーボードトラップ）に抵触するため実装しない。

### 抽象アクション拡張と領域位置記憶（ゲームパッド対応の下準備兼用）

- **`LogicalFocusAction` の拡張（ボタンアサインは扱わない）**:
  - キーボード入力から各ハンドラを直接呼ぶのではなく、FAB 操作・領域移動・メニュー開閉・サイドバー項目操作も抽象アクション（`LogicalFocusAction` の拡張、または用途別のアクションユニオンとの分離）経由でディスパッチする構造に統一し、将来のゲームパッドアダプタをそのまま接続できるようにする。
- **領域離脱・復帰時のカーソル位置記憶**:
  - `LogicalFocusState` 等に `region` ごとの直前 ID マップ（例: `Partial<Record<FocusRegion, string | null>>`）を持たせ、サイドバー・メニュー・メインカラムを往復したときに直前位置へ復帰できるようにする。
  - 削除やフィルタ変更で該当 ID が消えていた場合のみ先頭または `null` へフォールバックする。

### キーアサイン方針

- **カード操作（FAB 表示時・単体 / 複数共通）**:
  - 連結作成: `c`（一覧の連結バンドル切替は `Shift + c` へ変更）
  - 本文コピー: `y, y`（2 回押し。`y` 単体は未使用のため他キーへの遅延影響はない）
  - ピン留めトグル: `p`
  - 削除: `Delete` or `Backspace`（文字入力要素外限定）
  - タグ追加 / 削除: `g` / `Shift + g`
  - 色変更: `h`
- **上部バー・グローバル開閉**:
  - ワークスペースプルダウン: `Shift + w`
  - 右上メニュー: `Shift + m`
  - ソートメニュー: `Shift + s`（アクティブ＋プルダウン表示。カスタム並び替えボタンは DOM 上直後のため通常の `Tab` 移動に任せる）
  - 通知一覧（ベルアイコン）: `Shift + b`
  - 開いたメニュー内は `↑` / `↓` で項目移動、`Enter` で決定、`Escape` で閉じる。
- **領域移動・サイドバー内カーソル操作**:
  - メインカラム↔サイドバー移動: `Tab`（他に `Tab` を必要としない時限定。[main_column_tab_focus_exclusion.md](./main_column_tab_focus_exclusion.md) での `Tab` 対象外化を前提とする）
  - サイドバーフォーカス時、Filters / `Decks` / `Tags` へのカーソル移動: `↑` / `↓`
  - サイドバー項目アクティブ時限定操作: 条件追加 `i` / 除外条件追加 `e`（メイン側の編集 `e` と領域スコープで分離） / ピン `p` / 削除 `Delete` or `Backspace` / リネーム `r` / `Decks` 追加 `a`
  - `Tags` 管理メニューへのショートカットは不要（個別操作で代替可能）。
- **`Related Cards` 内カーソル操作**:
  - 矢印移動＋`Enter` 遷移に対応する。

### 実装時の注意点

- **大文字小文字判定**: [useGlobalShortcuts.ts](../../src/hooks/useGlobalShortcuts.ts) の `switch (key)` は大文字小文字を区別するため、`Shift + w` / `m` / `s` / `b` / `c` / `g` は `e.shiftKey` または大文字キー（`'W'` 等）の判定を揃える。
- **2 回押し（`y, y`）の状態管理**: 待機タイムアウト（400〜600ms 程度）を設け、タイマーは `onCleanup` で解放する。別キー押下・フォーカス領域移動・オーバーレイ開閉時は待機状態を必ずリセットし、`KeyHintBadge` 表記（`yy` 等）を統一する。
- **オーバーレイ表示中のキー制御**: `useGlobalShortcuts` はモーダル・ドロップダウン表示中に無効化されるため、ワークスペースプルダウン／右上メニュー／通知一覧／ソートメニュー側のコンポーネントで `↑` / `↓` / `Enter` / `Escape` を処理する。
- **領域スコープと安全性**: `Delete` / `Backspace` は `isEditableTarget()` で入力要素外に限定し、削除時は確認ダイアログまたは Undo トースト経由の安全性を維持する。`e.preventDefault()` によりブラウザの既定動作（`Backspace` 等）も抑止する。
- **ヘルプ・ヒント UI の同期**: [ShortcutHelpModal.tsx](../../src/components/modal/ShortcutHelpModal.tsx) および各 `KeyHintBadge`、関連テスト（`useGlobalShortcuts.test.ts` 等）を新キー体系へ更新する。
