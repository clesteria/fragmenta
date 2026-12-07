# Task 01: App.tsx からの表示設定永続化（ソート・連結・レイアウト）の分離

## 目的

[src/App.tsx](../../../../src/App.tsx) で管理しているワークスペース別ソート設定・連結表示設定・レイアウトモードの `localStorage` 永続化を専用カスタムフックへ分離し、`App.tsx` 本体の責務を軽量化するとともに単体テストを整備する。

## 要件・仕様

- **カスタムフック化（`src/hooks/useViewPreferences.ts`）**
  - [src/App.tsx](../../../../src/App.tsx) 内に散在している `SortPrefs` 型、`isNoteSortBy`、`loadBundleChainsPref`、`loadSortPrefs`、`sortPrefs`、`bundleChains`、`layoutMode` の初期化・永続化・更新ハンドラを集約する。
  - ストレージキー（`fragmenta_sort_prefs_${sortScopeKey}_v1`、`fragmenta_bundle_chains_v1`、`fragmenta_layout_v1`）の管理とフォールバック処理を維持する。
  - 設定変更時のみ更新される低頻度 state として扱い、他状態への不要な再レンダー波及を起こさない。
- **単体テストの整備（`src/hooks/useViewPreferences.test.ts`）**
  - `localStorage` の破損値・未保存時のフォールバック挙動およびワークスペース切替時の挙動を検証する。

## 完了条件

- `App.tsx` から表示設定の `localStorage` 読み書き・型ガードが除去され、`useViewPreferences` 経由で同等に動作すること。
- `useViewPreferences` の単体テストが追加され、`npm test`、`npm run lint`、および `npm run build` がパスすること。
