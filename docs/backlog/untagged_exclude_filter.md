# 未分類フィルタの除外設定対応

## 概要

サイドバーの「未分類」フィルタ項目について、他のフィルタ項目（タグ・デッキ・画像有無・カラー）と同様にコンテキストメニュー（右クリック／長押し）から「除外する」を設定できるようにする。

## 現状と課題

- [SidebarQuickFilters.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/SidebarQuickFilters.tsx)（将来的に「タグ」配下へ移動予定）の「未分類」項目はクリックによる絞り込み（`untaggedOnly`）のみに対応しており、コンテキストメニューによる「絞り込む／除外する」操作が存在しない。
- [facet.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/domain/facet.ts) の `FilterNotesOptions` および [useNoteFilters.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/hooks/useNoteFilters.ts) には `untaggedOnly: boolean` のみがあり、「未分類を除外（タグが 1 つ以上付与されている付箋のみ抽出）」を表す状態・条件評価が定義されていない。
- [FilterBreadcrumbBar.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/FilterBreadcrumbBar.tsx) にも未分類除外チップの表示・解除ハンドラが存在しない。

## 対応方針

- [facet.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/domain/facet.ts) の `FilterNotesOptions` に `excludeUntagged?: boolean`（または同等の除外フラグ）を追加し、`matchesConditions` で `note.tags.length === 0` の付箋を除外するロジックと単体テストを整備する。
- [useNoteFilters.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/hooks/useNoteFilters.ts) に未分類除外の状態管理・トグル／解除ハンドラを追加し、`untaggedOnly` と排他制御を行う。
- サイドバーの「未分類」項目に `useContextMenu` を接続し、「絞り込む」「除外する」メニューおよび除外中スタイル（`--th-danger-*`）を適用する。
- [FilterBreadcrumbBar.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/layout/FilterBreadcrumbBar.tsx) に「除外: 未分類」チップと解除操作を追加する。
- [DeckModal.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/modal/DeckModal.tsx) および `DeckConditions` で「未分類を除外」をデッキ条件として保存・参照対象に含めるか（マイグレーション・UI 含む）を実装時に決定する。
