# Task 04: `FontSettingsModal` の `solid/reactivity` 警告を解消

## 目的

`src/components/modal/FontSettingsModal.tsx` L89 で発生している ESLint の `solid/reactivity` 警告を解消し、`npm run lint` および GitHub Actions の `common-checks` を警告 0 件にする。

## 不変条件

- マウント時の `loadDisplayFontSettings()` 呼び出し回数を 1 回のまま維持する。
- モーダル初期表示時の `settings` および `highlightedValue` の初期値・挙動を一切変更しない。

## 非対象・決定済みトレードオフ

- `FontSettingsModal.tsx` や `FontPicker.tsx` の UI・フォントプレビュー挙動の変更は行わない。
- ESLint ルールの緩和・disable コメントによる回避は行わない。

## 要件・仕様

- **初期化順序の整理**
  - `src/components/modal/FontSettingsModal.tsx` で `const initialSettings = loadDisplayFontSettings()` をローカル定数として 1 回だけ読み込む。
  - `settings` の初期値に `initialSettings`、`highlightedValue` の初期値に `initialSettings.ui` を渡し、トラッキング外でのリアクティブ変数 `settings()` 呼び出しを除去する。

## 完了条件

- `src/components/modal/FontSettingsModal.tsx` の `solid/reactivity` 警告が解消されていること。
- 完了報告時に、要件と実装箇所・検証手段の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）が警告 0 件でパスすること。
