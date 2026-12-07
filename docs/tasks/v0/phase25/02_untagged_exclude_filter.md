# Task 02: 未分類フィルタの除外設定対応

## 目的

サイドバーの「未分類」フィルタ項目について、他のフィルタ項目（タグ・デッキ・画像有無・カラー）と同様にコンテキストメニューから「除外する」を設定できるようにし、フィルタ操作の一貫性を確保する。

## 要件・仕様

- **ドメインフィルタ条件の拡張（[src/domain/facet.ts](../../../../src/domain/facet.ts)）**
  - `FilterNotesOptions` に `excludeUntagged?: boolean`（または同等の除外フラグ）を追加し、`matchesConditions` で `note.tags.length === 0` の付箋を除外するロジックを実装する。
  - 未分類除外および `untaggedOnly` との組み合わせ時の単体テストを追加する。
- **フィルタ状態管理の拡張（[src/hooks/useNoteFilters.ts](../../../../src/hooks/useNoteFilters.ts)）**
  - 未分類除外の状態管理およびトグル／解除ハンドラを追加し、`untaggedOnly` との排他制御を行う。
- **サイドバー・パンくずバー UI の対応（[src/components/layout/SidebarQuickFilters.tsx](../../../../src/components/layout/SidebarQuickFilters.tsx), [src/components/layout/FilterBreadcrumbBar.tsx](../../../../src/components/layout/FilterBreadcrumbBar.tsx)）**
  - サイドバーの「未分類」項目に `useContextMenu` を接続し、「絞り込む」「除外する」メニューと除外中スタイル（`--th-danger-*`）を適用する。
  - `FilterBreadcrumbBar.tsx` に「除外: 未分類」チップおよび解除操作を追加する。
- **デッキ条件の扱い整理（[src/components/modal/DeckModal.tsx](../../../../src/components/modal/DeckModal.tsx)）**
  - `DeckConditions` で「未分類を除外」を保存・参照対象に含めるか（マイグレーション・UI 含む）を実装時に決定し、必要な場合は整合させる。

## 完了条件

- 「未分類」項目のコンテキストメニュー（右クリック／長押し）から「絞り込む」「除外する」を切り替えられ、`untaggedOnly` と排他で動作すること。
- 未分類除外が有効な間、タグが 1 つ以上付与された付箋のみが表示され、パンくずバーに除外チップが表示・解除できること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
