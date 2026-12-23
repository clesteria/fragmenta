# 選択モード FAB（BulkActionBar）の横展開サブアクション改修

- **想定区分（目安）**: PATCH

## 概要

選択モードの `BulkActionBar` で、関連する固定 2 択のアクションを親 FAB から横へサブボタン展開する構成に整理し、今後の `Move`（`Top` / `Bottom`）追加の受け皿とする。

## 現状と課題

- [src/components/layout/BulkActionBar.tsx](../../src/components/layout/BulkActionBar.tsx) では `addTag` / `removeTag` / `color` / `pin` / `delete` が同列の丸アイコン FAB として並び、`addTag` / `removeTag` / `color` はポップオーバーで操作する構成になっている。
- 関連操作（`Add tag` / `Remove tag`）が別 FAB として分散しており、今後 `Move`（`Top` / `Bottom`）などの 2 択アクションを追加するとボタン数が増えて見通しが悪くなる。

## 対応方針

- `BulkActionBar` に、親 FAB から固定少数のサブアクションボタンを横方向へ展開する共通 UI パターンを導入する。
- `Tag` を親 FAB とし、横展開で `Add` / `Remove` を選択できるように束ねる。選択後の実入力・タグ一覧選択 UI はモーダルへ分離する（可変長・入力を伴う操作を狭いフローティングから外す）。
- `Color` のポップオーバー仕様は現状維持とする。
- 本改修はカスタムソート UI 刷新（`Move` の `Top` / `Bottom` 追加）より先に実施する。
