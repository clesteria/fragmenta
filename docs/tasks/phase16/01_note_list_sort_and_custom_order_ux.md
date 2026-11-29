# Task 01: 付箋一覧のソート機能とカスタム順 UI/UX の改善

## 目的

付箋一覧（`MasonryGrid`）の並び替え機能について、更新日時・作成日時の昇順／降順対応、カスタムプルダウン化による PC 表示時の余白崩れ解消、および任意順（カスタム順）の操作導線の改善を行う。

## 要件・仕様

- **ソート順の昇順／降順対応と型・フォールバック**
  - `src/types/note.ts` の `NoteSortBy` 型を `'updated_at_desc' | 'updated_at_asc' | 'created_at_desc' | 'created_at_asc' | 'custom'` の 5 値へ拡張し、`src/domain/` のソートロジックを更新する。
  - デフォルト値は `'updated_at_desc'` とし、永続化データ内の旧値（`'updated_at'`, `'created_at'`）や想定外の値は `'updated_at_desc'` へフォールバックする。
- **カスタムプルダウンメニューへの刷新**
  - `src/components/masonry/MasonryGrid.tsx` のネイティブ `<select>` を廃止し、ワークスペース選択メニューと同等のカスタムプルダウンメニューへ変更する（PC 表示時の矢印・余白崩れを解消する）。
  - `'custom'` の表示名は従来の「カスタム順」から「任意」へ変更し、メニューの最上位に常時表示する。
- **任意順の起動導線と `NoteSortOrderModal` の挙動**
  - 従来の「順序を編集」ボタンからラベルを削除し、アイコンのみのボタンとして常時表示する。
  - `NoteSortOrderModal` は並び順を変更していない状態（`!isDirty`）でも Submit 可能とする。キャンセル時は元のソート順を維持し、Submit 時はソート順を `'custom'`（「任意」）へ切り替える。
- **閲覧専用モード（`isReadOnly`）の扱い**
  - 閲覧専用モード時はソート選択メニューおよび並び順編集ボタンを非表示とし、ソート順は `'custom'` 固定とする（`sort_order` 未設定項目は `updated_at_desc` 相当へフォールバック）。

## 完了条件

- 更新日時・作成日時の昇順／降順および任意順での並び替えが正しく動作し、旧値フォールバックを含め設定が永続化されること。
- PC / モバイル双方でカスタムプルダウンおよび並び順編集ボタンのレイアウト崩れがないこと。
- アイコンボタンから `NoteSortOrderModal` を開き、キャンセルで元のソート維持・Submit で「任意」へ移行できること（変更なし Submit を含む）。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
