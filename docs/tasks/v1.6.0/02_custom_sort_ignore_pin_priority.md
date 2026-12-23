# Task 02: カスタムソート時のピン留め先頭固定解除

## 目的

`sortBy === 'custom'` のときはピン留めカードの先頭引き上げを行わず、単一の `sort_order` 順をそのまま表示順序として尊重する。

## 要件・仕様

- **並び替えロジック・ピン更新時の日時維持**
  - [src/domain/chain.ts](../../../src/domain/chain.ts) の `splitAndSortNoteChains` は、`sortBy === 'custom'` 時でも常に Pinned 群と通常群に分割して Pinned 群を先頭へ配置しているため、[src/hooks/useWorkspaceOverlayFlows.ts](../../../src/hooks/useWorkspaceOverlayFlows.ts) の単一リスト通し採番と不整合が起きている。
  - `splitAndSortNoteChains`（または呼び出し側）で `sortBy === 'custom'` 時は Pinned 群の分離・先頭固定を行わず、`sort_order` 昇順（未設定は末尾＋更新日時降順）で整列する。
  - `sort_order` 未設定カード群でピン留め操作によって `updated_at` が更新されると `custom` 時のタイブレーク（更新日時降順）で先頭へ移動してしまうため、[src/repositories/localNoteRepository.ts](../../../src/repositories/localNoteRepository.ts) および [src/repositories/byosNoteRepository.ts](../../../src/repositories/byosNoteRepository.ts) の `bulkUpdatePinned` では `updated_at` を更新しない。
- **既存仕様の維持**
  - 日時順（`updated_at_*` / `created_at_*`）での Pinned 先頭固定、カード上の視覚的強調、`pinnedOnly` / `excludePinned` フィルタおよび Deck 条件としてのピン留め仕様は維持する。
- **テスト・設計書の更新**
  - [src/domain/chain.test.ts](../../../src/domain/chain.test.ts) の `custom` ソートテストを更新する。
  - [docs/design_spec.md](../../design_spec.md) を更新する。

## 完了条件

- `sortBy === 'custom'` 時に Pinned カードが先頭固定されず、`sort_order` 昇順（未設定は末尾＋更新日時降順）で表示されること。
- 日時順での Pinned 先頭固定、視覚的強調、フィルタ／Deck 条件としてのピン留め仕様が維持されていること。
- `npm test` および `npm run build` がパスすること。
- E2E テストを追加・変更した場合は、対象 spec がパスすること。
