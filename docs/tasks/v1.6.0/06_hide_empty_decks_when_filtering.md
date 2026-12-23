# Task 06: 絞り込み中に一致 0 件の Deck をサイドバー一覧から非表示にする

## 目的

絞り込み中に `Tag` と同じく、現在の表示条件と組み合わせて一致が 0 件になる `Deck` をサイドバー `Decks` 一覧から非表示にし、探索時のノイズを減らす。

> [!NOTE]
> データ構造・永続化形式（`notes.json` / `WorkspaceDataFile`）の変更や別ファイル分割は行わず、メモリ上の `filteredNotes` と `decks` の評価で実現する。

## 要件・仕様

- **「絞り込み中」の定義（FIX）**
  - [FilterBreadcrumbBar.tsx](../../../src/components/layout/FilterBreadcrumbBar.tsx) の `hasFilters` と同一条件とする（Tag・Deck・色・画像・ピン・連結・タグなしの各フィルタ、および検索語のいずれか 1 つでも有効な状態）。
  - Deck を 1 件選んだだけの状態も絞り込み中に含める。
- **絞り込み中の 0 件 Deck 非表示化（FIX）**
  - 絞り込み中は、現在の `filteredNotes` の中に各 `Deck` の条件と一致するカードが 1 件もない `Deck` を [SidebarDeckSection.tsx](../../../src/components/layout/SidebarDeckSection.tsx) の表示一覧およびキーボード巡回対象（[sidebarFocus.ts](../../../src/hooks/sidebarFocus.ts)）から除外する。
  - 表示中のカード全件に一致する `Deck` は表示を残す（Tag ファセットと同じ扱い）。
  - Deck の「除外」候補としての利用のみを目的に 0 件 Deck を表示し続けることはしない（Tag と同様）。
  - 件数表示は不要のため、1 件見つかった時点で早期打ち切り（`some` 相当）できる判定とする。
  - **非絞り込み時（全件表示時）の扱い**: 空 Deck（条件の指定ミスや今後カードを追加する予定の Deck）の編集・削除導線を失わないよう、非絞り込み時は 0 件でも表示を残す。
  - 連結条件を含む `Deck` 評価時の `linkedNoteIds` は、絞り込み後ではなく全カードから算出して `filterNotes` と結果を一致させる。
- **コンテキストメニュー・管理導線（FIX）**
  - 絞り込み中（`Deck` 以外のフィルタや検索語を含む）は、`Move up` / `Move down` を常に非表示とする（Task 04 の「Deck 選択中は非表示」を拡張）。
  - 全 Deck が非表示（選択済みまたは一致 0 件）の場合でも、`Decks` 見出しは残す。
  - 隠れた Deck にフォーカスカーソルがあった場合は、Task 04（選択した Deck が非表示になる場合）と同じ回復処理に委ね、実装時に挙動を確認する。
- **計算量・メモ化**
  - 通常規模（数百〜2,500 件、Deck 数個〜数十個）を前提とし、まずはキャッシュなしの早期打ち切り判定で実装して `facet.bench.ts` 等で速度を確認する。深いネスト参照時のみ `deckId × noteId` キャッシュ等を検討する。

## テストの追加・更新方針

- **単体テスト（`src/domain/facet.test.ts`）**
  - `filteredNotes`・全カード・`decks` から一致する `Deck` ID を判定する純粋関数について、一致あり／0 件除外、全件一致の維持、ネスト Deck・循環参照 Deck、連結条件で全カード基準の `linkedNoteIds` が使われるケースを追加する。
- **単体テスト（`src/hooks/sidebarFocus.test.ts`）**
  - 絞り込み中の一致 0 件 `Deck`（表示対象外の `Deck`）がキーボード巡回対象から除外されるケースを追加・確認する。
- **E2E テスト（`e2e/filters-and-decks.spec.ts`）**
  - 非絞り込み時は 0 件 `Deck` も一覧に表示され、編集・削除が可能であること。
  - 絞り込み中（Tag・検索語・Deck 等）に一致 0 件の `Deck` がサイドバーから非表示になり、解除すると再表示されること。
  - `Deck` 以外のフィルタで絞り込み中も、`Move up` / `Move down` が非表示になること。
  - 全 `Deck` が非表示になった場合でも `Decks` 見出しが残ること。
  - 既存の Task 04 テスト（`Exclude: Beta Deck` 適用状態で `Alpha Deck` を解除する手順）が、新仕様の「絞り込み中は 0 件 `Deck` を非表示」と整合するかも確認し、必要なら調整する。

## 完了条件

- 絞り込み中、現在の表示結果に対して一致 0 件の `Deck` がサイドバー `Decks` 一覧およびキーボード巡回対象から除外されること。
- 非絞り込み時には 0 件の `Deck` も一覧に表示され、編集・削除が可能であること。
- 絞り込み中（`Deck` 以外のフィルタを含む）は `Move up` / `Move down` が非表示になること。
- `npm test` および `npm run build` がパスすること。
- 追加・更新した E2E テスト（`e2e/filters-and-decks.spec.ts`）がパスすること。
