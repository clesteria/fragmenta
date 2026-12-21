# Task 04: カード枚数表示・ソートメニューのトップバー統合

## 目的

トップバー下に独立表示している `SortBar` を廃止し、カード枚数表示とソートメニューを `TopActionBar` へ統合して一覧の縦領域を広げる。

## 要件・仕様

- **`SortBar` の廃止と `src/components/layout/TopActionBar.tsx` への統合**
  - `src/components/layout/SortBar.tsx` の行占有を廃止し、必要なメニュー部品・ハンドラを `TopActionBar`（および `src/App.tsx`）へ移設する。
- **カード枚数表示**
  - 現行の `0 cards` と同様に、件数0件時も含めて常時表示する。
  - `BulkActionBar` の選択件数ピルと同じ `rounded-full` のピル形状にする。背景はアクセントカラーではなく通常文字色ベースの塗りとし、枠線だけの表現は避ける。
  - PC 時：検索ボタンの右、パンくずリストの左に配置する。数字と `Cards` の間に改行を入れ、`Cards` を小さめ・詰めた `line-height` にして横幅を抑える（視覚的に無理がある場合は実装時に再調整）。
  - モバイル時：トップバー中央に配置し、改行なしの1行表示にする（フィルタ未適用時・通常閲覧時にも件数が見えるようにする）。
- **ソートメニュー**
  - 右上メニュー（`Display and actions menu` / `appMenu`）の左（従来のベル通知位置）に枠線なしのアイコンボタンとして固定表示する。アイコンは従来のカスタムソート設定ボタンと同じ `ArrowUpDown` を使用する。
  - ボタン上への現在ソート順テキスト表示は行わず、`title` / `aria-label` に現在値を含める。
  - クリックで既存のソートメニューを表示する。`Custom` 行の右端に歯車アイコン（`Settings` 等）を配置し、カスタムソート設定モーダルを起動できるようにする。
  - `role="menuitemradio"` の `<button>` 内に歯車 `<button>` を入れ子にせず、行コンテナ内で兄弟要素として構成して HTML / ARIA 規約違反を避ける。
  - 既存条件（`isReadOnly` 時はソート操作を非表示、`count <= 1` 時はカスタムソート設定ボタンを `disabled`）を引き継ぐ。

- **テスト更新**
  - E2E テスト変更: `e2e/sort-order.spec.ts` で直接 `Edit sort order` をクリックしている箇所を、先にソートメニュー（`Cards sort order`）を開いて `Custom` 行右端の歯車ボタン（`Edit sort order`）を押す手順へ更新する。
  - E2E テスト変更: `e2e/readonly-delivery.spec.ts` の `Cards sort order` 非表示検証を、`aria-label` に現在値を含む仕様に合わせて部分一致（`/Cards sort order/`）へ更新する。

## 完了条件

- `SortBar` の独立行が表示されず、カード枚数表示とソートメニューが `TopActionBar` 内に配置されていること。
- PC・モバイルそれぞれで指定の位置にカード枚数ピルが表示されること。
- ソートメニューから全ソート種別および `Custom` 行右端の歯車ボタン経由でカスタムソート設定モーダルが開けること。
- `role="menuitemradio"` 内に `<button>` が入れ子になっていないこと。
- `isReadOnly` 時・`count <= 1` 時の制御が維持されていること。
- 対象 E2E テストが更新され、`npm test` および `npm run build` がパスすること。
