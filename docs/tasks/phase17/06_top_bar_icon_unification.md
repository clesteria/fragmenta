# Task 06: トップバーのメニュー・サイドバーアイコン統一

## 目的

トップバー右上の展開メニューの視認性を直感的な 3 本線アイコンへ改め、あわせてモバイル表示時のサイドバー起動アイコンを PC 表示と統一して操作アイコンの一貫性を高める。

## 要件・仕様

- **右上展開メニューアイコンの変更**
  - `src/components/layout/TopActionBar.tsx` の右上展開メニューボタンのアイコンを `MoreVertical` から `Menu`（3 本線）へ変更する。
- **モバイル時サイドバー開閉アイコンの統一**
  - `src/components/layout/TopActionBar.tsx` 左端のモバイルサイドバー起動ボタンのアイコンを `Menu` から `PanelLeftOpen` へ変更し、PC 表示時のサイドバー開閉アイコン（`src/components/layout/Sidebar.tsx` の `PanelLeftOpen` / `PanelLeftClose`）と統一する。
  - `src/components/layout/Sidebar.tsx` のモバイルドロワー内閉じるボタンのアイコンを `X` から `PanelLeftClose` へ変更する。

## 完了条件

- トップバー右上の展開メニューボタンに `Menu` アイコンが表示されること。
- モバイル表示時のサイドバー開閉ボタンに `PanelLeftOpen` / `PanelLeftClose` アイコンが表示され、PC 表示と統一されていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
