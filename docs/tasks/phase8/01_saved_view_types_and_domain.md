# Task 01: スマートビュー（仮称）の型定義・ドメインロジック実装

## 目的
検索・ファセット条件を名前付きで保存し、さらに別のスマートビュー自体を「含む／除外」条件として組み合わせられるデータモデルと純粋関数（再帰評価・循環参照防止・クリーンアップ）を実装する。

## 要件・仕様
- **型定義（`src/types/note.ts`, `src/types/workspace.ts`）**
  - `SavedViewConditions` 型を定義する。インポート／復元時のタグ ID 再採番に耐えるため、タグは ID ではなくタグ名ベースで保持する。
    - `includedTagNames: string[]`（AND 条件）
    - `excludedTagNames: string[]`（NOT 条件）
    - `untaggedOnly: boolean`
    - `searchQuery: string`
    - `mediaFilter?: MediaFilter | null`
    - `excludedMediaFilter?: MediaFilter | null`
    - `selectedColors?: NoteColor[]`
    - `excludedColors?: NoteColor[]`
    - `includedViewIds?: string[]`（他ビューを条件に含める：AND 条件）
    - `excludedViewIds?: string[]`（他ビューを除外する：NOT 条件）
  - `SavedView` 型を定義する（`id`, `name`, `sort_order?`, `conditions: SavedViewConditions`）。
  - `WorkspaceDataFile` に `saved_views?: SavedView[]` をオプショナルで追加し、既存データ（`saved_views` なし）との後方互換性を維持する。
- **ドメイン関数（`src/domain/savedView.ts`, `src/domain/facet.ts`）**
  - `FilterNotesOptions` に `includedViewIds?: string[]`, `excludedViewIds?: string[]`, `savedViews?: SavedView[]` を追加し、`filterNotes` で対象ビューの条件を再帰評価できるようにする。
  - 再帰評価時は `visitedViewIds: Set<string>` を引き回し、万が一循環参照データが存在しても無限ループせず安全に評価を打ち切る。
  - `FilterNotesOptions` ⇔ `SavedViewConditions` の相互変換ヘルパー（現在のタグ一覧から ID ⇔ タグ名変換）を実装する。
  - `validateSavedViewLinks`：保存・更新時に自己参照および他ビュー間の循環参照（DAG 違反）を検出し、エラーを返す。
  - クリーンアップ関数：あるビューを削除した際に他ビューの `includedViewIds` / `excludedViewIds` から削除対象 ID を除去する関数、およびタグ削除時に各ビューの `includedTagNames` / `excludedTagNames` を整合させる関数を提供する。

## テスト
- `src/domain/savedView.test.ts` および `src/domain/facet.test.ts` に以下を追加：
  - 単一ビュー条件の保存・復元・フィルタ一致判定
  - 他ビューを `includedViewIds` / `excludedViewIds` に指定したネスト評価（2段・3段）
  - 自己参照・直接循環（A→B→A）・間接循環（A→B→C→A）の検出と拒否
  - 壊れた循環データが渡された場合でも `filterNotes` が無限再帰しないこと
  - ビュー削除時・タグ削除時の参照クリーンアップ

## 完了条件
- ドメイン層・型定義が実装され、新規および既存の単体テストがすべてパスすること。
