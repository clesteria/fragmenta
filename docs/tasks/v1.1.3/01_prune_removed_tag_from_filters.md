# Task 01: フィルタ中タグ消滅時の選択状態自動クリーンアップ

- **区分**: PATCH

## 目的

タグでフィルタリングした状態で全カードの該当タグを削除すると、フィルタ対象が 0 件になると同時にパンくずリストやサイドバーのタグ一覧も消えて解除不能になる不具合を修正する。

## 要件・仕様

- **消滅タグ ID の自動クリーンアップ（`src/stores/filtersStore.ts` / `src/stores/notesStore.ts`）**
  - `filtersStore.ts` の `selectedTags` / `excludedTags` は `params.tags()` に存在するタグのみを解決しているため、一括タグ削除（`bulkRemoveTag`）や単体編集で全ノートからタグが消滅すると、`selectedTagIds` / `excludedTagIds` に ID が残ったまま `selectedTags` / `excludedTags` が空になり、`FilterBreadcrumbBar` が非表示になる。
  - データ更新時（またはリアクティブな整合処理）で、`params.tags()` に存在しなくなったタグ ID を `selectedTagIds` / `excludedTagIds` から自動除去する。
- **単体テスト整備**
  - `deleteTags` 以外の経路（`bulkRemoveTag`・`updateNote` 等）で全ノートからタグが消滅した場合に `selectedTagIds` / `excludedTagIds` がクリーンアップされるテストを `filtersStore.test.ts` / `notesStore.test.ts` に追加する。

## 完了条件

- フィルタ中のタグを全カードから除去しても、存在しないタグ ID がフィルタに残り続けて 0 件＆解除不能にならないこと。
- `npm test` および `npm run build` がパスすること。
