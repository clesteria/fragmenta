# Task 05: パンくずリストの All clear 挙動統一とデザイン改善

## 目的

パンくずリストの `All clear` ボタンのクリア範囲を検索キーワード込みで `Esc`・モバイル版と統一し、見た目とモバイル時の操作性を改善する。

## 要件・仕様

- **クリア範囲の統一（`src/App.tsx`, `src/components/layout/FilterBreadcrumbBar.tsx`）**
  - PC 版 `FilterBreadcrumbBar`（`variant="inline"`）の `All clear` も `includeSearch: true` で検索条件と検索キーワードを一括クリアする仕様に統一する（`Esc`・PC・モバイルで同一挙動）。
  - PC 版で「検索キーワードのみ入力中（他フィルタ0件）」のときはパンくずリスト自体が非表示のままとし、`All clear` ボタンは表示しない（検索入力欄の `×` や `Esc` で解除する）。
- **デザイン改善（`src/components/layout/FilterBreadcrumbBar.tsx`）**
  - `All clear` ボタンの `border-radius` を `rounded-full` に変更し、アイコンのみ時に真円になるデザインにする。
- **モバイル操作性改善（`src/components/layout/TopActionBar.tsx`, `src/components/layout/FilterBreadcrumbBar.tsx`）**
  - モバイルの検索フローティング内（`variant="vertical"`）で `Clear all` を押した場合、フローティング自体も閉じるようにする。

- **テスト更新**
  - E2E テスト変更・削除: `e2e/mobile-viewport.spec.ts` の `Clear all filters` 直後にある `Close keyword search` クリックを削除し、検索フローティングが自動で閉じたこと（`toBeHidden()`）を検証する形へ更新する。
  - E2E テスト追加: PC 版 `All clear` でフィルタ条件と検索キーワードが一括クリアされること（および PC 版で検索キーワードのみ入力中は `All clear` が非表示であること）を確認する。

## 完了条件

- PC 版 `All clear`・モバイル版 `Clear all`・`Esc` のいずれでも検索条件と検索キーワードが一括クリアされること。
- `All clear` ボタンが `rounded-full` 形状で表示されること。
- モバイルで `Clear all` を押した際に検索フローティングが閉じること。
- 対象 E2E テストが更新され、`npm test` および `npm run build` がパスすること。
