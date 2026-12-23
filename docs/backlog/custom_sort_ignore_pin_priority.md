# カスタムソート時のピン留め先頭固定解除

- **想定区分（目安）**: PATCH

## 概要

`sortBy === 'custom'` のときはピン留めカードの先頭引き上げを行わず、単一の `sort_order` 順をそのまま表示順序として尊重する。

## 現状と課題

- [src/domain/chain.ts](../../src/domain/chain.ts) の `splitAndSortNoteChains` は、`sortBy === 'custom'` 時でも常に Pinned 群と通常群に分割し、Pinned 群を先頭へ配置して結合している。
- 一方で [src/hooks/useWorkspaceOverlayFlows.ts](../../src/hooks/useWorkspaceOverlayFlows.ts) の並び替えリストは Pinned と通常を区別せず単一リストで通し採番しているため、操作結果と一覧表示が一致しないねじれが生じている。
- 今後、一覧上の D&D 等のカスタムソート操作を実装する際も、暗黙の Pinned 先頭引き上げがあると「指定した位置に置いたのに先頭へ飛ばされる」不整合が起きる。

## 対応方針

- `splitAndSortNoteChains`（または呼び出し側）で `sortBy === 'custom'` 時は Pinned 群の分離・先頭固定を行わず、`sort_order` 昇順（未設定は末尾＋更新日時降順）で整列する。
- 日時順（`updated_at_*` / `created_at_*`）での Pinned 先頭固定、カード上の視覚的強調、`pinnedOnly` / `excludePinned` フィルタおよび Deck 条件としてのピン留め仕様は維持する。
- [src/domain/chain.test.ts](../../src/domain/chain.test.ts) の `custom` ソートテストおよび [docs/design_spec.md](../design_spec.md) を更新する。
