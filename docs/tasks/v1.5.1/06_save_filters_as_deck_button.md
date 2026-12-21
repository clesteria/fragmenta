# Task 06: パンくずリストからの現在条件 Deck 保存導線への移行

## 目的

サイドバー `Decks` のインライン保存フォームを廃止し、PC はパンくずリスト（チップ実幅領域）の右クリックメニュー、モバイルは検索フローティング内の `Add deck` ボタンから「現在の条件を引き継いだ `DeckModal` を開く」導線へ移行する。

## 要件・仕様

- **PC 時の導線（`src/components/layout/TopActionBar.tsx`, `src/components/layout/FilterBreadcrumbBar.tsx`）**
  - トップバー常設の `SaveDeckButton` は配置しない。
  - `FilterBreadcrumbBar`（`variant="inline"`）の**チップ実幅コンテナ（`w-fit max-w-full`）**に単一の `onContextMenu` を設定し、右クリックで 1 行メニュー（`Save current filters as deck`）を表示する（`isReadOnly` 時は発火させない）。
  - チップ右側の何もない空白部分での右クリックでは発火させない。
  - 押下時は現在の検索・絞り込み条件を初期値として引き継いだ新規作成状態の `DeckModal` を開く。
- **モバイル時の導線（`src/components/layout/FilterBreadcrumbBar.tsx`, `src/components/layout/TopActionBar.tsx`）**
  - 検索フローティング内（`variant="vertical"`）の `Active filters` の右（`Clear all` から離した位置）に `SaveDeckButton` を配置する（`isReadOnly` 時は非表示）。
  - アイコンは `SingleCardActionFabs.tsx` の `LinkCreateIcon` と同じ重ね手法（ベースアイコン `Layers` の右下 `-right-1 -bottom-1` にフチ取り付き `Plus` を配置）を踏襲する。
  - 周囲（`Clear all`）と合わせてラベル `Add deck` を表示するピル型（`rounded-full`）とする（`title` / `aria-label` は `Save current filters as deck` を維持）。
  - 押下時は検索フローティングを閉じてから、現在条件を引き継いだ `DeckModal` を開く。
- **サイドバーの整理（`src/components/layout/SidebarDeckSection.tsx`）**
  - インライン保存フォームを削除し、サイドバーの `+` ボタンは常に空条件の新規作成 `DeckModal` を開く単一挙動へ整理する。
- **初期条件引き継ぎの配線（`src/App.tsx`, `src/components/modal/DeckModal.tsx`, `src/components/modal/AppModals.tsx`）**
  - `mode="create"` 時にも現在条件の `DeckConditions` を初期値として渡せるように `DeckModal` の props と `App.tsx` の配線を更新する。

- **テスト更新**
  - E2E テスト変更: `e2e/filters-and-decks.spec.ts` のサイドバーインライン保存に依存する箇所を、PC 版パンくずのチップ実幅領域の右クリックメニューから現在条件を引き継いだ `DeckModal` を開いて作成する手順へ更新する。
  - E2E テスト追加:
    - `e2e/filters-and-decks.spec.ts`: PC 版パンくず右側の何もない空白部分の右クリックではコンテキストメニューが発火しないこと。
    - `e2e/mobile-viewport.spec.ts`: モバイル検索フローティング内の `Add deck` ボタンから現在条件付き `DeckModal` を開けること。
    - `e2e/readonly-delivery.spec.ts`: `isReadOnly` 時に右クリックメニュー／保存ボタンが出ないこと。

## 完了条件

- PC 版パンくずのチップ実幅領域の右クリックメニューから、現在の検索・絞り込み条件を引き継いだ新規作成状態の `DeckModal` が開けること。
- PC 版パンくず右側の空白部分の右クリックではメニューが発火しないこと。
- モバイル版の検索フローティング内 `Add deck` ボタンから、条件を引き継いだ `DeckModal` が開けること。
- `isReadOnly` 時は右クリックメニュー・保存ボタンともに表示されないこと。
- サイドバー `Decks` のインライン保存フォームが廃止され、`+` ボタンが常に空条件の新規作成 `DeckModal` を開くこと。
- 対象 E2E テストが更新され、`npm test` および `npm run build` がパスすること。
