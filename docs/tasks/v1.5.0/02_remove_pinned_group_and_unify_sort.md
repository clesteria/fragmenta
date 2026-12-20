# Task 02: Pinned / Normal グループ分け廃止と単一ソートの上部追従化

## 目的

メイン一覧の `Pinned` / `Other` グループ分け表示と 2 系統ソートを廃止し、単一化されたソート条件とカード件数表示を上部固定バー下へ追従配置する。

## 要件・仕様

- **前提**
  - [01_pinned_filter_domain_and_sidebar.md](./01_pinned_filter_domain_and_sidebar.md) が完了していること。
- **グループ分け表示の廃止と `Pinned` 先頭優先の維持**
  - [MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx) の `Pinned` / `Other` セクション分割（見出し・区切り線・折りたたみ状態）・2 系統ソートコントロールを廃止し、単一の一覧として描画する。
  - 同一一覧内でも `Pinned` は通常カードより常に先頭側に優先表示する（`Pinned` と `Normal` を分けて同じ単一 `sortBy` でソートし、`[...sortedPinned, ...sortedNormal]` で結合して混在させない）。
  - `custom` ソート時も一覧描画は `Pinned` 群内の `sort_order` 順 → 通常群内の `sort_order` 順で結合表示する（旧 `pinned_sort_order` しか持たず `sort_order` 未設定のカードは `Pinned` 群内末尾＋`updated_at` 降順）。
  - 並び替えモーダル（[CardSortOrderModal.tsx](../../../src/components/modal/CardSortOrderModal.tsx)）は `Pinned` / 通常を区別せず単一の `sort_order` 順リストとして並び替え、保存時に通しの `sort_order` を採番する。
  - [AppModals.tsx](../../../src/components/modal/AppModals.tsx)・[useModalState.ts](../../../src/hooks/useModalState.ts)・[useWorkspaceOverlayFlows.ts](../../../src/hooks/useWorkspaceOverlayFlows.ts) の `sortModalGroup: 'pinned' | 'normal' | null` を単一ソート用の boolean / フラグへ簡素化する（`v1.4.3` で導入した `ModalState` の `returnFocusNoteId` および `handleCloseModalState(hasNote?)` の復帰処理・テストを壊さないこと）。
  - [logicalFocus.ts](../../../src/hooks/logicalFocus.ts) の `SpatialSection`（`'pinned' | 'normal'`）分岐を整理し、セクション境界を跨がない制限を不要にする。
- **上部固定バー下への追従配置**
  - [App.tsx](../../../src/App.tsx) のスクロール領域外（上部固定バー下）へ、単一化されたソート選択メニュー・カスタム並び替えボタン・カード件数表示を配置する。
  - Read-Only モード時は件数のみ表示し、ソートメニュー・カスタム並び替えボタンは非表示とする（ソート順は従来通り `displayPrefs().readOnlySortBy` を使用）。
  - ソートメニューの直後にカスタム並び替えボタンを置く DOM 順を維持する（後続タスク `05` で `Shift + s` → 通常 `Tab` 移動を前提にするため）。
- **ソート順 2 系列の簡素化と後方互換**
  - ビュー設定（`sortPrefs` / [viewPreferencesStore.ts](../../../src/stores/viewPreferencesStore.ts)）および [chain.ts](../../../src/domain/chain.ts) から `pinned` 系列を廃止し、`normal` 側の単一ソートへ一本化する。
  - `localStorage` の保存キー（`fragmenta_sort_prefs_<scope>_v1`）は `_v1` のまま維持し、旧 `{ pinned, normal }` 形式への互換分岐は持たず、新形式でない値はデフォルト（`updated_at_desc`）へフォールバックする。
  - 永続化データ内の `pinned_sort_order` は [noteIntegrity.ts](../../../src/domain/noteIntegrity.ts) が未知／旧フィールドで例外を投げない構造であるため、破壊的マイグレーションは行わず、参照・採番だけを外して既存データに残っていてもエラーにせず無視する。
- **テスト・設計同期**
  - `chain.test.ts` / `useViewPreferences.test.ts` / `useModalState.test.ts` / `useWorkspaceOverlayFlows.test.ts` / `logicalFocus.test.ts`（`SpatialSection` 整理）/ `notesStore.test.ts`（`pinned_sort_order` 廃止・単一ソートでの `Pinned` 先頭優先）/ `noteIntegrity.test.ts`（`pinned_sort_order` を含む旧データ読み込み）を更新・追加する。
  - `useViewPreferences.test.ts` に旧 `{ pinned, normal }` 形式の `localStorage` 値からデフォルト（`updated_at_desc`）へフォールバックするケースを追加する。
  - [CardSortOrderModal.tsx](../../../src/components/modal/CardSortOrderModal.tsx) の単一リスト並び替え・通し `sort_order` 保存に対する単体テストを追加する（または `useWorkspaceOverlayFlows.test.ts` で保存時の採番を検証する）。
  - `getByRole('region', { name: 'Pinned cards' })` に依存する既存 E2E（[sort-order.spec.ts](../../../e2e/sort-order.spec.ts) / [bulk-and-workspaces.spec.ts](../../../e2e/bulk-and-workspaces.spec.ts) / [note-crud.spec.ts](../../../e2e/note-crud.spec.ts)）を更新し、[readonly-delivery.spec.ts](../../../e2e/readonly-delivery.spec.ts) に Read-Only 時の上部固定バー下件数のみ表示の検証を追加する。
  - [ShortcutHelpModal.tsx](../../../src/components/modal/ShortcutHelpModal.tsx) の `Home / End` 説明文（`current section` 表記）を単一一覧仕様に合わせて更新し、必要に応じて [design_spec.md](../../../docs/design_spec.md) を同期する。

## 完了条件

- メイン一覧がグループ分け（見出し・折りたたみ）なしで単一一覧として描画され、常に `Pinned → Normal` の順を維持し、`Pinned` の絞り込みは `01` の組み込みフィルタで行えること。
- スクロール時もソート条件（Read-Only 時は件数のみ）とカード件数表示が上部固定バー下に追従すること。
- `pinned_sort_order` を含む既存データ（ローカル／BYOS）がエラーなく読み込め、旧形式の `localStorage` 設定はデフォルト値へフォールバックすること。
- `npm test` および `npm run build` がパスすること。
