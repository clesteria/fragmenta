# Task 04: タグ荷札アイコンの右肩上がり統一

## 目的

アプリ内で使用しているタグ（荷札）アイコンの傾きをすべて逆向き（右肩上がり）に統一する。

## 要件・仕様

- **共通 `TagIcon` コンポーネントの新設（[src/components/ui/TagIcon.tsx](../../../../src/components/ui/TagIcon.tsx)）**
  - `lucide-react` の `Tag` アイコンに `-scale-x-100` を適用した共通 `TagIcon` コンポーネントを作成する。
- **全使用箇所の置換**
  - 以下のすべてのタグアイコン使用箇所を共通 `TagIcon` へ置き換え、向きを統一する：
    - [src/components/layout/SidebarTagList.tsx](../../../../src/components/layout/SidebarTagList.tsx)（管理モード・通常モード）
    - [src/components/layout/FilterBreadcrumbBar.tsx](../../../../src/components/layout/FilterBreadcrumbBar.tsx)（適用中タグチップ）
    - [src/components/layout/BulkActionBar.tsx](../../../../src/components/layout/BulkActionBar.tsx)（`TagActionIcon`）
    - [src/components/modal/NoteTagEditor.tsx](../../../../src/components/modal/NoteTagEditor.tsx)（詳細モーダルのタグ入力欄）

## 完了条件

- アプリ内のすべてのタグ荷札アイコンが右肩上がりの向きで統一表示されること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
