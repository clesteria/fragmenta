# Task 05: アイコンボタン表現・スタイルの統一

## 目的

モーダルヘッダーやオーバーレイ・各種バー等に配置されているアイコンボタン（「閉じる」「保存」「削除」等）の表現・サイズ・`title` 属性・ダークモード hover スタイルのばらつきを解消し、アプリ全体の UI 統一感を高める。

## 背景

- 現状、`NoteChainFocusModal.tsx` 右上の閉じるボタンだけ `<X /><span>閉じる</span>` の文字付きピルボタンであり、他モーダルのアイコンのみの閉じるボタンと表現が異なっている。
- アイコンのみのボタン間でも、`title` 属性の欠落（`WorkspaceModal.tsx`・`ImageLightboxModal.tsx`・`BulkActionBar.tsx`）、アイコンサイズの混在（`h-4 w-4` と `h-4.5 w-4.5`）、ダークモード hover 背景の有無（`dark:hover:bg-[var(--th-surface)]/10`）といった微差が存在する。

## 要件・仕様

- **文字ラベルを排し「アイコンのみ」に統一**
  - `NoteChainFocusModal.tsx` 右上の「`× 閉じる`」ボタンの文字ラベルを撤去し、アイコンのみの閉じるボタンへ統一する。
- **`title` / `aria-label` 属性の手厚い統一**
  - `WorkspaceModal.tsx`、`ImageLightboxModal.tsx`、`BulkActionBar.tsx` など `title` が欠落しているアイコンボタンへ `title` を補完し、全対象ボタンが `title` と `aria-label` の双方を備えるようにする。
- **アイコンサイズおよびダークモード hover スタイルの統一**
  - モーダルヘッダーおよび閉じるボタンのアイコンサイズを大きい方（`h-4.5 w-4.5`）へ統一する。同グループに並ぶ保存（`Check`）・削除（`Trash2`）ボタンも同じく `h-4.5 w-4.5` に揃える（`ImageLightboxModal.tsx` の全画面用 `h-5 w-5` 等、用途上妥当な例外は明示する）。
  - hover スタイルはダークモード対応（`hover:bg-black/6 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10` 等）の手厚い表現へ統一する。
- **共通コンポーネントまたは共通クラスへの集約**
  - 共通の `IconButton` コンポーネント（または共通スタイル定数）を新設し、各モーダルヘッダー・オーバーレイ・バー等の対象ボタンを移行する。

## 完了条件

- `NoteChainFocusModal.tsx` を含む対象ボタンがアイコンのみ表現へ統一されていること。
- 対象アイコンボタンすべてに適切な `title`・`aria-label`・統一サイズ（`h-4.5 w-4.5`）・ダークモード対応 hover スタイルが適用されていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
