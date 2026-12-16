# Task 06: フォーカスビュー用の日付フォーマット分離設定

## 目的

カード一覧での日付表示フォーマット（`noteDateFormat`）とは別に、フォーカスビュー（`CardChainFocusModal`）専用の付箋日付フォーマットを指定できるようにする。

## 要件・仕様

- **設定項目の追加**
  - 既存の `VITE_NOTE_DATE_FORMAT` / `WorkspaceMeta.noteDateFormat` に合わせ、フォーカスビュー用の日付フォーマット設定として環境変数 `VITE_FOCUS_NOTE_DATE_FORMAT` および `WorkspaceMeta.focusNoteDateFormat`、設定 UI を追加する。
  - 未指定時は一覧の `noteDateFormat`（または `VITE_NOTE_DATE_FORMAT`）へフォールバックするか、時分秒付きの既定フォーマット（例：`%Y/%m/%d(%a) %H:%M:%S`）を適用する。
- **フォーカスビューへの反映**
  - `src/components/modal/CardChainFocusModal.tsx` 内のメインカード（および必要に応じた連結カード）の日付フォーマット解決を専用設定へ切り替える。

## 完了条件

- 一覧とフォーカスビューで異なる日付フォーマット（例：一覧は年月日、フォーカスビューは時分秒あり）を設定・表示できること。
- `npm test` および `npm run build` がパスすること。
