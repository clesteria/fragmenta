# Task 07: コンテキストメニュー通常項目のホバー背景色統一

## 目的

`ContextMenu` の項目（`MenuItem`）において、`.dark`（One Dark Pro）時に `--th-surface` と `--th-accent-soft` が同色（`#2c313c`）であるために通常項目（`default`）のホバー背景色が変化しない不具合を解消し、すべてのバリアントでホバー時の視覚的フィードバックが得られるよう揃える。

## 要件・仕様

- **通常項目（`default`）ホバー背景色の変更**
  - `src/components/ui/ContextMenu.tsx` の `MenuItem` において、`variant === 'default'` のホバー背景クラスを `hover:bg-[var(--th-accent-soft)]` から `hover:bg-[var(--th-surface-hover)]`（Light: `#f0f0f2`、Dark: `#3e4451` の無彩色ハイライト）へ変更する。
  - `warning`（`hover:bg-[var(--th-warning)]/12`）および `danger`（`hover:bg-[var(--th-danger-soft)]`）の既存表現は維持する。

## 完了条件

- Light / Dark 双方で `ContextMenu` の通常項目（編集・本文のコピー・複数選択・絞り込む等）へホバーした際、背景色が明確に変化すること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
