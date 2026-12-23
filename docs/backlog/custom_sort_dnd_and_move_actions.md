# カスタムソート UI の刷新（一覧 D&D と Move アクション）

- **想定区分（目安）**: MINOR

## 概要

全件 1 列モーダル（`CardSortOrderModal`）を廃止し、`custom` ソート時の一覧上 D&D（近距離・直前割り込み）と `BulkActionBar` の `Move` アクション（遠距離・`Top` / `Bottom`）に置き換える。

> [!NOTE]
> 前提となる先行改修として [bulk_action_fab_sub_actions.md](./bulk_action_fab_sub_actions.md)（FAB の横展開サブアクション）および [custom_sort_ignore_pin_priority.md](./custom_sort_ignore_pin_priority.md)（`custom` 時の Pinned 先頭固定解除）がある。

## 現状と課題

- [src/components/modal/CardSortOrderModal.tsx](../../src/components/modal/CardSortOrderModal.tsx) はワークスペース全件を 1 列リストで表示して D&D・上下ボタンで並び替える構成であり、数百枚規模では実用性が低い。
- 一覧上から直接カードを割り込ませる手段や、先頭・末尾へ素早く移動する手段がない。

## 対応方針

- **一覧上 D&D（近距離・任意位置割り込み）**:
  - 選択状態（単体・複数）のカードを掴み、ドロップ先カードの**直前**へ割り込ませる（リアルタイムの押し出しアニメーションは行わない）。
  - ドラッグ中は、選択中のカードとドラッグ先（ホバー中の）カード以外を暗く表示して操作対象と移動先を明示する。
  - 選択中のカード自身へのドロップは何もしない（no-op）。
  - モバイル／タッチ環境では D&D を抑止し、`Move`（`Top` / `Bottom`）のみ利用可能とする。
- **`Move` アクション（遠距離移動）**:
  - `BulkActionBar` に `Move` 親 FAB を追加し、横展開で `Top` / `Bottom` の各ボタンを表示する。
  - 既存の `custom` 順を意図せず崩すことを防ぐため、`Move` アクションは `sortBy === 'custom'` 時のみ表示・有効化する。
  - 中間から中間への遠距離移動はスコープ外として割り切り、必要になった時点で `Move` サブアクション等へ追加検討する。
- **フィルタ中の抑止**:
  - ファセット条件・文字列検索（`searchQuery`）など、表示枚数が全件より減る絞り込みが適用されている間は `Move` ボタンを非表示とし、D&D も抑止する。
  - フィルタで絞って選択し、フィルタ解除で全件表示に戻しても [src/hooks/useSelectionAndTagManage.ts](../../src/hooks/useSelectionAndTagManage.ts) の仕様上選択状態は維持されるため、そのまま移動できる。
- **Chain 束ね表示（`bundleChains = true`）時の扱い**:
  - 機能の抑止は行わず、ヘッドカード単位で D&D / `Move` に対応する（現行の `sortChainsBy` / `updateNoteOrders` のヘッド基準と一致）。束ねられた子カードの `sort_order` は変更しない。
- **`sort_order` の採番方式**:
  - 現行スキーマ（`sort_order?: number`）を変更せず、[src/hooks/noteStateUtils.ts](../../src/hooks/noteStateUtils.ts) の `buildNoteOrderUpdates` による全件連番振り直し（`0, 1, 2...`、`updated_at` は更新しない）を維持する。
- **現行モーダルの廃止**:
  - 置き換え完了後に [src/components/modal/CardSortOrderModal.tsx](../../src/components/modal/CardSortOrderModal.tsx) および [src/components/layout/TopActionBar.tsx](../../src/components/layout/TopActionBar.tsx) のモーダル起動導線を整理する。
