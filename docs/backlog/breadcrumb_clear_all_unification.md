# パンくずリストの All clear 挙動統一とデザイン改善

- **想定区分（目安）**: PATCH

## 概要

パンくずリストの `All clear` ボタンのクリア範囲を検索キーワード込みで `Esc`・モバイル版と統一し、見た目とモバイル時の操作性を改善する。

## 現状と課題

- `src/hooks/useGridFocusAndShortcuts.ts` の `Esc`（`onClearFilters`）は `{ includeSearch: true, recordUndo: true }` で呼ばれ、モバイル版 `FilterBreadcrumbBar`（`variant="vertical"`）の `Clear all` も `onClearAll()` と `onClearSearchQuery()` の両方を呼んでいる。
- 一方、PC 版 `FilterBreadcrumbBar`（`variant="inline"`）の `All clear`（`src/App.tsx`）は `clearFilters({ recordUndo: true })` のみで検索キーワードが残る。
- ボタン形状がフィルタチップと同じ `rounded-md` で、全クリア操作としての存在感が弱い。
- モバイルで `Clear all` を押しても検索フローティングが開いたままになり、閉じるのに2アクション必要になる。

## 対応方針

- PC 版 `All clear` も `includeSearch: true` で検索条件と検索キーワードを一括クリアする仕様に統一する（`Esc`・PC・モバイルで同一挙動）。
- `All clear` ボタンの `border-radius` を `rounded-full` に変更し、アイコンのみ時に真円になるデザインにする。
- モバイルの検索フローティング内で `Clear all` を押した場合、フローティング自体も閉じるようにする。
