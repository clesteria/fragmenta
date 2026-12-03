# App.tsx からの表示設定永続化（ソート・連結・レイアウト）の分離

## 概要

`src/App.tsx` で管理しているワークスペース別ソート設定・連結表示設定・レイアウトモードの `localStorage` 永続化を、専用カスタムフックへ分離する。

## 現状と課題

- `src/App.tsx` 内に `SortPrefs` 型、`isNoteSortBy`、`loadBundleChainsPref`、`loadSortPrefs`、`sortPrefs`、`bundleChains`、`layoutMode` の読み書き処理が約 95 行にわたって散在している。
- ストレージキー管理とフォールバック処理が `App.tsx` 本体の責務を圧迫している。

## 対応方針

- **カスタムフック化（例: `src/hooks/useViewPreferences.ts`）**:
  - `sortPrefs`（`fragmenta_sort_prefs_${sortScopeKey}_v1`）、`bundleChains`（`fragmenta_bundle_chains_v1`）、`layoutMode`（`fragmenta_layout_v1`）の初期化・永続化・更新ハンドラを集約する。
  - 設定変更時のみ更新される低頻度 state として扱い、他状態への不要な再レンダー波及を起こさない。
  - 単体テストで `localStorage` の破損値・未保存時のフォールバック挙動を検証する。
