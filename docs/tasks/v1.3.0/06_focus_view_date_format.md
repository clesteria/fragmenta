# Task 06: フォーカスビュー用の日付フォーマット分離設定

## 目的

カード一覧での日付表示フォーマット（`noteDateFormat`）とは別に、フォーカスビュー（`CardChainFocusModal`）専用の付箋日付フォーマットを指定できるようにする。

## 要件・仕様

- **設定項目の追加**
  - 既存の `VITE_NOTE_DATE_FORMAT` / `WorkspaceMeta.noteDateFormat` に合わせ、フォーカスビュー用の日付フォーマット設定として環境変数 `VITE_FOCUS_NOTE_DATE_FORMAT` および `WorkspaceMeta.focusNoteDateFormat`、ワークスペース編集モーダル（`WorkspaceEditModal.tsx`）の設定 UI を追加する。
  - 一覧側の `noteDateFormat` とは独立して解決し、解決優先順位は `WorkspaceMeta.focusNoteDateFormat` → `VITE_FOCUS_NOTE_DATE_FORMAT` → 時分秒付きの既定フォーマット（`%Y/%m/%d(%a) %H:%M:%S`）とする。
  - `src/domain/export.ts`、`src/domain/importData.ts`、`src/byos/remoteMigration.ts` のメタ情報読み書きにも `focusNoteDateFormat` を含める。
  - `src/vite-env.d.ts` および `.env.example` に `VITE_FOCUS_NOTE_DATE_FORMAT` を追記する。
- **フォーカスビューへの反映**
  - `src/components/modal/CardChainFocusModal.tsx` 内のメインカードおよび連結カードの日付フォーマット解決を専用設定へ切り替える。

## 完了条件

- 一覧とフォーカスビューで異なる日付フォーマット（例：一覧は年月日、フォーカスビューは時分秒あり）を設定・表示できること。
- `npm test` および `npm run build` がパスすること。
