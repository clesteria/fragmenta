# Task 02: PC 表示時における下部トースト表示時の FAB 位置固定

## 目的

PC 表示（`md:` 以上）では画面中央の `UndoToast` / `PendingSyncToast` と右下の FAB 群が重ならないため、下部トースト表示時に FAB を上へ退避させず定位置に保ち、不要な移動による視線ブレを防ぐ。モバイル（`< md`）では従来通り上へ退避させて重なりを回避する。

## 要件・仕様

- **トースト最大幅の上限設定（[UndoToast.tsx](../../../src/components/layout/UndoToast.tsx)）**
  - ラベル長によって横幅が広がりすぎて `md:`（768px）付近の右下 FAB（共有 FAB 含む）と干渉するのを防ぐため、`md:max-w-md` 相当の最大幅制限を設定する（ラベル自体はすでに `truncate` 指定済み）。
- **FAB 退避位置のモバイル限定化（[App.tsx](../../../src/App.tsx)・[BulkActionBar.tsx](../../../src/components/layout/BulkActionBar.tsx)）**
  - `hasBottomToast()` が有効な場合の `bottom-20`（およびカーソルアクティブ時の `bottom-34`）の退避クラスをモバイル幅（`< md`）のみに限定し、`md:` 以上では通常時と同じ `bottom-6`（または定位置）に維持する（例: `bottom-20 md:bottom-6`）。
  - 対象: [App.tsx](../../../src/App.tsx) の右下 FAB 群（新規追加・カーソル編集・共有）、および [BulkActionBar.tsx](../../../src/components/layout/BulkActionBar.tsx) のコンテナ。

## 完了条件

- PC 表示（`md:` 以上）で `UndoToast` または `PendingSyncToast` が表示された際、右下の FAB 群および `BulkActionBar` が上下に移動せず、トーストとも重ならないこと。
- モバイル表示（`< md`）では従来通り下部トースト表示時に FAB 群・`BulkActionBar` が上へ退避し、トーストと重ならないこと。
- `npm test`、`npm run lint`、`npm run build`、および `npx playwright test` がパスすること。
