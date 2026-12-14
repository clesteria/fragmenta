# Task 01: Untagged が 0 件時のサイドバー非表示化

## 目的

サイドバーのタグ一覧上部に固定表示している `Untagged` について、該当するタグなし Card が 0 件のときまで常に表示されてノイズになる状態を解消する。他の `Tag` と同様に、件数が 0 の場合はサイドバーから非表示にする。

## 要件・仕様

- **0 件時の `Untagged` 表示制御（`src/components/layout/SidebarTagList.tsx`）**
  - `Untagged` ボタンの表示条件を `!(props.isManagingTags && !props.isReadOnly) && props.untaggedCount > 0` に変更する。
  - タグ整理モード（`Manage tags`）中および `untaggedCount === 0` のときは非表示とする。
  - `untaggedOnly` / `excludeUntagged` が有効な状態でも、`untaggedCount === 0` となった場合は通常タグと同様にサイドバー上から非表示とし、解除はパンくずバー（`FilterBreadcrumbBar`）等から行える前提とする。

- **関連表示・テストの確認**
  - `SidebarTagList.tsx` で `untaggedCount === 0` かつ `tagFacets.length === 0` の場合のフォールバック表示に破綻がないことを確認する。
  - 必要に応じて `docs/design_spec.md` のサイドバー `Untagged` 記述を同期する。

## 完了条件

- タグなし Card が 0 件のとき、サイドバーに `Untagged` が表示されないこと。
- タグなし Card が 1 件以上存在し、かつタグ整理モードでないときのみ `Untagged` が件数バッジ付きで表示されること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
