# Task 04: 閉じるボタン等アイコンボタン表現の統一

## 目的

モーダルや全画面オーバーレイ等に配置されている「閉じる」ボタンの表現（`NoteChainFocusModal.tsx` のように文字ラベル「閉じる」を付与するものと、他モーダルのように `X` アイコン＋`title` / `aria-label` のみのもの）の差異を解消し、UI 全体の一貫性を高める。

## 背景

- 現状、`NoteChainFocusModal.tsx` 右上の閉じるボタンは `<X />` + `<span>閉じる</span>` のピル型ボタンである一方、`NoteDetailHeader.tsx`、`WorkspaceEditModal.tsx`、`WorkspaceModal.tsx`、`DeckModal.tsx`、`SettingsModal.tsx`、`NoteSortOrderModal.tsx`、`ImageLightboxModal.tsx` 等は `<X />` アイコンのみ（`title` や `aria-label` で補足）となっている。
- Phase 13 の Task 02 でモーダル共通基盤を整備するタイミングと対象コンポーネントが重なるため、本フェーズ内で表現方針を決定し統一する。

## 要件・仕様

- **表現方針の決定と統一**
  - 「アイコン＋文字ラベル（`× 閉じる`）」または「アイコンのみ（`×` + `title` / `aria-label`）」のいずれかに表現方針を統一する（全画面オーバーレイとヘッダー付きモーダルで共通化するかどうかも含めて統一ルールを定める）。
- **共通コンポーネントまたは共通パターンの適用**
  - 統一対象となるボタン群（モーダル・フォーカスビュー・ライトボックス等。必要に応じてサイドバー／各種バーの閉じるボタンも含むか検討）に対し、スタイル・アクセシビリティ属性（`aria-label` / `title`）・disabled 時の見た目を統一する。

## 完了条件

- 対象となる閉じるボタンの表現が統一されたルールに沿っていること。
- すべての対象ボタンで適切な `aria-label` / `title` が設定され、キーボード・クリック操作が維持されていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
