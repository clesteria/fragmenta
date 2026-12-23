# Task 03: カスタムソート UI の刷新（一覧 D&D と Move アクション）

## 目的

全件 1 列モーダル（`CardSortOrderModal`）を廃止し、`custom` ソート時の一覧上 D&D（近距離・直前割り込み）と `BulkActionBar` の `Move` アクション（遠距離・`Top` / `Bottom`）に置き換える。

> [!NOTE]
> 前提となる先行タスクとして [01_bulk_action_fab_sub_actions.md](./01_bulk_action_fab_sub_actions.md)（FAB の横展開サブアクション）および [02_custom_sort_ignore_pin_priority.md](./02_custom_sort_ignore_pin_priority.md)（`custom` 時の Pinned 先頭固定解除）がある。

## 要件・仕様

- **一覧上 D&D（近距離・任意位置割り込み）**
  - 選択状態（単体・複数）のカードを掴み、ドロップ先カードの**直前**へ割り込ませる（リアルタイムの押し出しアニメーションは行わない）。
  - 誤操作による意図しない順序変更を防ぐため、選択されていないカードは掴めない（`draggable` にしない）。
  - 公開モードでは選択状態が常に解除される（`useSelectionAndTagManage`）ため、掴める対象がなく D&D は発生しない。
  - ドラッグ中は、選択中のカードとドラッグ先（ホバー中の）カード以外を暗く表示して操作対象と移動先を明示する（Masonry の再配分結果と食い違う上端水平線や、選択済み表現と重複する枠線・ハイライトは付けない）。
  - 選択中のカード自身へのドロップは何もしない（no-op）。
  - モバイル／タッチ環境では D&D を抑止し、`Move`（`Top` / `Bottom`）のみ利用可能とする。判定は `(pointer: coarse)` 等のメディアクエリを基準とする（既存の判定ユーティリティはない）。
- **複数カード移動時の並び**
  - D&D・`Move` のいずれも、選択中のカード同士は現在の表示順を保ったまま一塊として挿入する。
- **`Move` アクション（遠距離移動）**
  - `BulkActionBar` に `Move` 親 FAB を追加し、横展開で `Top` / `Bottom` の各ボタンを表示する。
  - 既存の `custom` 順を意図せず崩すことを防ぐため、`Move` アクションは `sortBy === 'custom'` 時のみ表示・有効化する。
  - 中間から中間への遠距離移動はスコープ外とする（必要になった時点で `Move` サブアクション等へ追加検討する）。
- **フィルタ中の抑止**
  - ファセット条件・文字列検索（`searchQuery`）など、表示枚数が全件より減る絞り込みが適用されている間は `Move` ボタンを非表示とし、D&D も抑止する。
  - 判定は [src/stores/filtersStore.ts](../../../src/stores/filtersStore.ts) で `filteredNotes().length < notes().length` を派生値として提供する（UI 内の `FilterBreadcrumbBar` の `hasFilters` は表示形式依存のため流用しない）。条件が適用されていても全件が表示されている場合は、全件が採番対象となるため抑止しない。
  - フィルタで絞って選択し、フィルタ解除で全件表示に戻しても [src/hooks/useSelectionAndTagManage.ts](../../../src/hooks/useSelectionAndTagManage.ts) の仕様上選択状態は維持されるため、そのまま移動できる。
- **Chain 束ね表示（`bundleChains = true`）時の扱い**
  - 機能の抑止は行わず、ヘッドカード単位で D&D / `Move` に対応する（現行の `sortChainsBy` / `updateNoteOrders` のヘッド基準と一致）。束ねられた子カードの `sort_order` は変更しない。
- **`sort_order` の採番方式**
  - 現行スキーマ（`sort_order?: number`）を変更せず、[src/hooks/noteStateUtils.ts](../../../src/hooks/noteStateUtils.ts) の `buildNoteOrderUpdates` による全件連番振り直し（`0, 1, 2...`、`updated_at` は更新しない）を維持する。
- **現行モーダルの廃止・ドキュメント／テスト更新**
  - 置き換え完了後に [src/components/modal/CardSortOrderModal.tsx](../../../src/components/modal/CardSortOrderModal.tsx) および [src/components/layout/TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx) のモーダル起動導線を整理する。
  - 現行の `handleSaveSortOrder` は保存と同時に `sortBy` を `custom` へ切り替えているが、廃止後の `custom` への切り替えはソートメニューのみで行う。
  - [e2e/sort-order.spec.ts](../../../e2e/sort-order.spec.ts) を新 UI 前提で書き直し、[docs/design_spec.md](../../design_spec.md) のソートメニュー・モーダル一覧の記述を更新する。

## 完了条件

- `custom` ソートかつ全件表示時に、選択中カードの一覧上 D&D（直前割り込み）と `BulkActionBar` の `Move`（`Top` / `Bottom`）で並び替えできること。
- フィルタにより表示枚数が全件より少ない間、および `sortBy !== 'custom'` 時・タッチ環境で、規定どおり操作が抑止されること。
- `CardSortOrderModal` とその起動導線が廃止され、`docs/design_spec.md` が同期されていること。
- `npm test` および `npm run build` がパスすること。
- `npx playwright test e2e/sort-order.spec.ts --project=blink` がパスすること。
