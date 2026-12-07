# Task 11: カーソルアクティブ＋未選択時の e 編集ショートカットと編集 FAB 追加

## 目的

付箋が未選択かつグリッドカーソル（`.note-cursor-beam`）が表示されている状態でも `e` キーで対象付箋の編集を開けるようにするとともに、同状態専用の右下 FAB メニュー構成（最下段に「編集」、その上に「新規作成」）を追加し、モバイル操作時の押しやすさとキーボード操作の連続性を高める。

## 要件・仕様

- **カーソルアクティブ＋未選択時の `e` ショートカット有効化**
  - [App.tsx](../../../../src/App.tsx) の `canEditSelected` / `onEditSelectedNote`（および必要に応じて [useGlobalShortcuts.ts](../../../../src/hooks/useGlobalShortcuts.ts)・[ShortcutHelpModal.tsx](../../../../src/components/modal/ShortcutHelpModal.tsx)）を拡張し、単体選択時に加えて「未選択かつカーソル表示中（`logicalFocus.region === 'main' && logicalFocus.isVisible && logicalFocus.itemId !== null`）」かつ編集可能（`!isReadOnly && !isManagingTags`）な場合に `e` キーでカーソル位置の付箋の編集モーダルを開けるようにする。
  - 論理位置（`itemId`）のみ保持して `isVisible === false` の状態（選択解除直後やクリック直後など、画面上にカーソルが表示されていない状態）では `e` ショートカットを有効化しない。
- **カーソルアクティブ＋未選択状態用の右下 FAB メニュー追加**
  - [App.tsx](../../../../src/App.tsx) の右下 FAB 領域（`!isReadOnly && !isMobileSidebarOpen && !isManagingTags && selectedNoteIds.length === 0`）において、グリッドカーソルが表示中（`isVisible === true`）な間は「編集（`Pencil`）」ボタンを最下段（その状態でのトップレベルアクションとしてモバイルで押しやすい一番下の位置）に追加し、「新規作成（`SquarePen`）」ボタンをその上へスライド配置する。
  - 論理位置（`itemId`）のみ維持してカーソルが非表示（`isVisible === false`）の間は編集 FAB を追加表示せず、通常の未選択状態（新規作成 FAB のみ、または FAB メニュー非展開状態）とする。
  - ボタンサイズは従来の FAB 基準（`h-12 w-12` の大サイズ）とし、「新規作成」と「編集」の両方を同サイズで揃える。
  - 「編集」FAB のデザイン（枠線・色・`KeyHintBadge` による `e` ヒント表示など）は [BulkActionBar.tsx](../../../../src/components/layout/BulkActionBar.tsx) の単体編集 FAB と揃え、「新規作成」FAB にも常時 `KeyHintBadge` による `n` ヒント表示を付与する（非タッチ環境のみ表示）。
  - 出現・退場や移動のアニメーション方針は既存の FAB メニュー（[FloatingPresence.tsx](../../../../src/components/ui/FloatingPresence.tsx)・`.animate-floating-enter` / `.animate-floating-exit`・標準の `transition`）と統一し、専用の例外ケースを作らない。
- **テスト・ドキュメント同期**
  - [useGlobalShortcuts.test.ts](../../../../src/hooks/useGlobalShortcuts.test.ts) や関連テスト・[design_spec.md](../../../design_spec.md) に必要な更新があれば反映する。

## 完了条件

- 未選択かつグリッドカーソル表示中に `e` キーでカーソル位置の付箋の編集モーダルが開くこと。
- 未選択かつグリッドカーソル表示中に、最下段に「編集」FAB、その上にスライドした「新規作成」FAB が表示され、いずれも `h-12 w-12` で他の FAB メニューと同一のアニメーション基準で動作すること。
- `npm test` および `npm run build` がパスすること。
