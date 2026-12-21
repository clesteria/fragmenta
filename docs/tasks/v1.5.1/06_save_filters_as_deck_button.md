# Task 06: パンくずリストからの現在条件 Deck 保存導線への移行

## 目的

サイドバー `Decks` のインライン保存フォームを廃止し、パンくずリスト（PC・モバイル）に「現在の条件を引き継いだ `DeckModal` を開く」ボタンを配置する。

## 要件・仕様

- **Deck 保存ボタンの配置・見た目（`src/components/layout/TopActionBar.tsx`, `src/components/layout/FilterBreadcrumbBar.tsx`）**
  - 「現在の条件を Deck として保存」ボタンを追加する（`isReadOnly` 時は非表示）。
  - 押下時はインライン入力ではなく、現在の検索・絞り込み条件を初期値として引き継いだ `DeckModal` を開く。
  - 見た目はアイコンのみ・真円（`rounded-full`）とし、`SingleCardActionFabs.tsx` の `LinkCreateIcon` と同じ重ね手法（ベースアイコン `Layers` の右下 `-right-1 -bottom-1` にフチ取り付き `Plus` を配置）を踏襲する。
  - PC 時：検索ボタン（および Task 04 のカード枚数ピル）とパンくずリストの間に配置する。パンくずリスト（`<Show when={hasFilters()}>`）の外側に置き、検索キーワードのみ入力中（他フィルタ0件）でも表示されるようにする。
  - モバイル時：検索フローティング内（`variant="vertical"`）に同じボタンを配置し、誤タップ防止のため `Active filters` の右（`All clear` から離した位置）に置く。
- **サイドバーの整理（`src/components/layout/SidebarDeckSection.tsx`）**
  - インライン保存フォームを削除し、サイドバーの `+` ボタンは常に新規作成の `DeckModal` を開く単一挙動へ整理する。
- **初期条件引き継ぎの配線（`src/App.tsx`, `src/components/modal/DeckModal.tsx`）**
  - `mode="create"` 時にも現在条件の `DeckConditions` を初期値として渡せるように `DeckModal` の props と `App.tsx` の配線を更新する。

- **テスト更新**
  - E2E テスト変更: `e2e/filters-and-decks.spec.ts` のサイドバーインライン保存（`Save current filters as deck` → `Save deck`）に依存する箇所を、PC 版保存ボタンから現在条件を引き継いだ `DeckModal` を開いて作成する手順へ更新する。
  - E2E テスト追加: PC 版で検索キーワードのみ入力中（他フィルタ0件）でも Deck 保存ボタンが表示されて条件が引き継がれること、モバイル検索フローティング内から現在条件付き `DeckModal` を開けること、および `readonly-delivery.spec.ts` で `isReadOnly` 時に Deck 保存ボタンが非表示であることを確認する。

## 完了条件

- PC・モバイル双方のパンくずリストから、現在の検索・絞り込み条件を引き継いだ新規作成状態の `DeckModal` が開けること。
- `isReadOnly` 時は保存ボタンが表示されないこと。
- サイドバー `Decks` のインライン保存フォームが廃止され、`+` ボタンが常に空条件の新規作成 `DeckModal` を開くこと。
- 対象 E2E テストが更新され、`npm test` および `npm run build` がパスすること。
