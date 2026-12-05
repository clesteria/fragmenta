# Task 03: サイドバーのホバー強調・未分類配置変更・アイコン色統一

## 目的

サイドバー内のホバー強調・タグ管理モードの選択表現・未分類項目の配置・アイコン色を整理し、ライト／ダークテーマ双方での視認性と一覧内の一貫性を向上させる。

## 要件・仕様

- **ホバー強調表現の統一（[SidebarDeckSection.tsx](../../../src/components/layout/SidebarDeckSection.tsx), [SidebarTagList.tsx](../../../src/components/layout/SidebarTagList.tsx), [SidebarQuickFilters.tsx](../../../src/components/layout/SidebarQuickFilters.tsx)）**
  - デッキ・タグ・未分類・下部属性ボタンのホバー表現を `hover:bg-black/6 dark:hover:bg-white/8` に統一し、ダークテーマ上でもホバー変化が視認できるようにする。
- **「タグを管理」モードのチェックボックス廃止と選択表現（[src/components/layout/SidebarTagList.tsx](../../../src/components/layout/SidebarTagList.tsx)）**
  - 管理モード中のチェックボックス UI を削除する。
  - 選択中行は青文字（`--th-accent-text`）を使わず、ホバー状態と区別できる強調（`bg-black/10 font-medium text-[var(--th-text-strong)] dark:bg-white/12` 等）で表現し、`aria-pressed` を付与する。
- **「未分類」のタグ配下先頭固定への移動（[src/components/layout/Sidebar.tsx](../../../src/components/layout/Sidebar.tsx), [SidebarTagList.tsx](../../../src/components/layout/SidebarTagList.tsx), [SidebarQuickFilters.tsx](../../../src/components/layout/SidebarQuickFilters.tsx)）**
  - 「未分類」をフッター（`SidebarQuickFilters`）から「タグ」配下（`SidebarTagList`）のスクロール領域最上部へ移動し、他タグと同一の行レイアウト・バッジで表示する（タグ管理モード中は対象外のため非表示）。
  - ※「未分類」のコンテキストメニューからの除外機能は [untagged_exclude_filter.md](../../backlog/untagged_exclude_filter.md) として別タスクで扱う。
- **デッキとタグのアイコン色の統一**
  - タグ一覧の荷札アイコン色を `--th-text-subtle` から、デッキアイコン（`--th-text-muted`）と同等の濃い側（`text-[var(--th-text-muted)]`）へ統一する。

## 完了条件

- ライト／ダーク双方でサイドバー項目のホバー・管理モード選択状態・アイコン色が明確に視認できること。
- 「未分類」が「タグ」配下の一番上に固定表示され、クリックで既存の絞り込み・解除が動作すること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
