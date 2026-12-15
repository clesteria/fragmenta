# Task 02: タグ管理メニューへの Rename（重複時統合）追加

- **区分**: MINOR

## 目的

タグ整理モード（1 件選択時）およびタグのコンテキストメニューから既存タグの名称変更（Rename）を行えるようにし、変更先が既存タグと重複する場合は確認ダイアログを介して統合（マージ）する。

## 要件・仕様

- **導線とインライン入力 UI（[TagManageBar.tsx](../../../src/components/layout/TagManageBar.tsx) / [SidebarTagList.tsx](../../../src/components/layout/SidebarTagList.tsx)）**
  - `TagManageBar.tsx` で `selectedCount === 1` のときのみ `Rename` 操作を提供し、単一タグのコンテキストメニュー（`SidebarTagList.tsx`）にも `Rename` を追加する。
  - どちらから呼んだ場合も、サイドバー上の該当タグ名の位置でインライン入力を行い、確定（Enter）時に重複判定へ進む（前後が完全一致する場合は変更なしで終了）。
- **重複確認と統合時の整合ルール（`noteRepository.ts` / `localNoteRepository.ts` / `byosNoteRepository.ts` / `notesStore.ts`）**
  - 変更先が正規化名（`toLowerCase()`）で既存タグと一致する場合は、大文字・小文字のみの変更を含めて特別扱いせず `ConfirmDialog` で確認を行う。
  - 承認後、別タグとの統合であればノートの `tagIds` 置換・重複除去、旧 `Tag` 削除、`Deck` 条件のタグ名置換を一括実行する（同一タグの表記変更時は `Tag.name` / `TagConfig` / `Deck` 条件の名称を更新）。
  - `TagConfig`（ピン留め状態・`sort_order`）は統合先タグの設定に従う。
  - 適用中フィルタ（`selectedTagIds` / `excludedTagIds`）は旧タグ ID を統合先 ID へ付け替えて重複除去する。
- **テスト整備**
  - `localNoteRepository.test.ts` / `byosNoteRepository.test.ts` / `notesStore.test.ts` に単一リネーム・大文字小文字変更・重複統合（`TagConfig` / `Deck` / フィルタ整合含む）の単体テストを追加する。

## 完了条件

- `TagManageBar`（1 件選択時）およびコンテキストメニューの双方からインラインでタグ名を編集できること。
- 重複時は `ConfirmDialog` を経てノート・`Tag`・`TagConfig`・`Deck`・適用中フィルタが整合更新され、BYOS モードでもローカル蓄積と `pushPendingChanges` で同期できること。
- `npm test` および `npm run build` がパスすること。
