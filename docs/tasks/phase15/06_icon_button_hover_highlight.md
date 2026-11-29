# Task 06: アイコンボタン（閉じるボタン等）のホバー強調統一

## 目的

モーダルの閉じるボタン等に共通利用されている `IconButton` の `default` バリアントについて、ダークモード時にホバー背景色がモーダル背景（`--th-surface`）と同色化してホバー変化が視認できない問題を解消し、`ContextMenu` と同じ基準のホバー強調へ揃える。

## 要件・仕様

- **ホバー背景色の変更**
  - `src/components/ui/IconButton.tsx` の `default` バリアントにおけるホバー背景クラス（`hover:bg-black/6 ... dark:hover:bg-[var(--th-surface)]/10`）を、`ContextMenu` の通常項目（`docs/tasks/phase14/07_context_menu_default_item_hover.md`）と同じ `hover:bg-[var(--th-surface-hover)]` へ変更する。
  - 通常時（非ホバー時）の視認性・背景への溶け込み改善については別検討（`docs/backlog/icon_button_resting_visibility.md`）として本タスクのスコープ外とする。

## 完了条件

- Light / Dark 双方で、モーダルの閉じるボタン等の `IconButton`（`default`）にホバーした際、`--th-surface-hover` による背景色の変化が明確に視認できること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
