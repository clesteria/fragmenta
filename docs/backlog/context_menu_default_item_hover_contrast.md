# コンテキストメニュー通常項目のホバー背景色統一

## 概要

`ContextMenu` の項目（`MenuItem`）において、`warning`（ピン留め等）や `danger`（削除等）の項目はホバー時に背景色が変化してハイライトされる一方、通常項目（`default`）はホバー時の背景色変化が視認できないため、通常項目もホバー時に背景色が明確に変化するよう揃える。

## 現状と課題

- `src/components/ui/ContextMenu.tsx` の `MenuItem` では、バリアントごとに以下のホバー背景クラスを指定している：
  - `danger`: `hover:bg-[var(--th-danger-soft)]`
  - `warning`: `hover:bg-[var(--th-warning)]/12`
  - `default`: `hover:bg-[var(--th-accent-soft)]`
- メニューサーフェス（`MENU_SURFACE_CLASS`）の背景色 `--th-surface` に対して `--th-accent-soft` のコントラストが十分でない（またはテーマによって差が視認しづらい）ため、通常項目だけホバー時の背景色変化が起きないように見える。

## 対応方針

- `MenuItem` の `variant === 'default'` におけるホバー背景色を見直し、`warning` / `danger` と同様にホバーフィードバックが明確に視認できるトークンまたは透明度指定（例：`hover:bg-[var(--th-accent)]/12` や `hover:bg-black/6 dark:hover:bg-white/10` 等、テーマ整合性のある表現）へ統一する。
- Base16 セマンティックカラーマッピング（Phase 14 Task 04）の配色整理とあわせて、One Light / One Dark Pro およびカスタムテーマ双方で視認性を確認する。
