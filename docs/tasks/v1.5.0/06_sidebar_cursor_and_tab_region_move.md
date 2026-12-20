# Task 06: サイドバー内カーソル操作とメインカラム↔サイドバー Tab 移動

## 目的

サイドバー内の Filters / `Decks` / `Tags` をキーボードの `↑` / `↓` で移動して項目操作できるようにし、メインカラム↔サイドバー間の `Tab` 領域移動（直前位置への復帰付き）を実装する。

## 要件・仕様

- **前提**
  - `v1.4.3`（[01_main_column_tab_focus_exclusion.md](../v1.4.3/01_main_column_tab_focus_exclusion.md)）でカード内補助要素が `Tab` 対象外になっていること。
  - [04_logical_focus_action_and_region_memory.md](./04_logical_focus_action_and_region_memory.md) の領域別カーソル位置記憶・抽象アクションが実装されていること。
- **領域移動**
  - 他に `Tab` を必要としない時（モーダル・検索入力・ドロップダウン非表示時）に限り、`Tab` でメインカラム↔サイドバーを移動する。
  - サイドバーが閉じている状態で `Tab` を押した場合はサイドバーを開いてフォーカスを移し、そのまま再度 `Tab` でメインカラムへ戻った場合はサイドバーを閉じる（一時オープンを示すフラグ `openedSidebarByTab` 等で管理し、マウス操作や `b` での明示開閉時はフラグを解除する）。
  - 移動時は `04` の位置記憶を使い、復帰元の直前項目へ戻る（消失時は先頭／`null` フォールバック）。
- **サイドバー内カーソル移動・項目操作**
  - [Sidebar.tsx](../../../src/components/layout/Sidebar.tsx)（[SidebarBuiltinFilters.tsx](../../../src/components/layout/SidebarBuiltinFilters.tsx)・デッキ一覧・[SidebarTagList.tsx](../../../src/components/layout/SidebarTagList.tsx)）で `↑` / `↓` 移動と視覚ハイライトに対応する。
  - サイドバーフォーカス中かつ項目アクティブ時限定で、以下を `04` の抽象アクション経由で発火させる：
    - 条件追加: `i`
    - 除外条件追加: `e`（メイン側の編集 `e` と領域スコープで分離）
    - ピン: `p`
    - 削除: `Delete` or `Backspace`（確認ダイアログ等の安全性を維持）
    - リネーム: `r`（`Tags` 項目専用）
    - `Decks` 編集: `s`（`Decks` 項目専用、`DeckModal` を開く）
    - `Decks` 追加: `a`（サイドバーフォーカス中は項目種別を問わず有効とし、既存 `+` ボタンと同じくフィルタ適用時はインライン保存フォーム、未適用時は `DeckModal` を開く）
  - 0 件で `disabled` の組み込みフィルタはカーソル巡回（`↑` / `↓`）でスキップする。
  - Read-Only 時は編集系操作（`p` / `Delete` or `Backspace` / `r` / `s` / `a`）を無効化する。
  - `Tags` 管理メニューへのショートカットは割り当てない（個別操作で代替可能）。
- **ヘルプ・テスト**
  - [ShortcutHelpModal.tsx](../../../src/components/modal/ShortcutHelpModal.tsx) にサイドバー内操作・`Tab` 領域移動の案内を反映する。
  - サイドバーのフォーカス移動順・各項目操作の領域スコープ分離（特に `e` がメインのカード編集を誤爆しないこと）・`Tab` 往復と復帰位置保持・`openedSidebarByTab` の状態遷移（閉状態 → `Tab` で開く → `Tab` で戻ると閉じる／途中でマウスや `b` で明示操作した場合は閉じない）を単体テスト／E2E で検証する。

## 完了条件

- モーダルや入力欄が開いていない状態で、`Tab` によりメインカラム↔サイドバーを直前位置へ復帰しながら往復でき、閉状態から `Tab` で一時オープンしたサイドバーは `Tab` で戻ると閉じること。
- サイドバー内で `↑` / `↓` 移動と `i` / `e` / `p` / `Delete` or `Backspace` / `r` / `s` / `a` がアクティブ項目に対して動作し、メイン側と誤爆しないこと。
- `npm test` および `npm run build` がパスすること。
