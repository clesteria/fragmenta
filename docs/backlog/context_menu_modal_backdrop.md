# コンテキストメニュー表示中の背景操作ブロック

## 概要

コンテキストメニュー表示中にメニュー外をタップまたはクリックした際、メニューを閉じる動作と同時に背後の UI（モバイル時のサイドバーバックドロップ等）が反応してしまう挙動を抑止し、モーダル的な排他制御を導入する。

## 現状と課題

- `src/hooks/useDismissableLayer.ts` は `document` の `mousedown` でメニューを閉じるのみで、後続の `click` イベントや他要素への伝播を遮断していない。
- モバイル時に `src/components/layout/Sidebar.tsx` のドロワーバックドロップ（`onClick={onCloseMobile}`）がある状態でサイドバー内のタグ・デッキのコンテキストメニューを開き、キャンセル目的でサイドバー外をタップすると、メニューが閉じた直後にバックドロップのクリックも発火し、サイドバーごと閉じてしまう。
- PC でもメニュー表示中に背景の付箋やボタンをクリックすると、メニューを閉じるだけでなく背後のアクションがそのまま発火する。

## 対応方針

- `src/components/ui/ContextMenu.tsx` の Portal 描画内に透明なフルスクリーンバックドロップ（例：`fixed inset-0` でメニュー直下の `z-index` に配置）を設け、メニュー表示中の外側タップ・クリック・右クリックを吸収してメニューを閉じるだけの挙動にする（PC・モバイル共通）。
- `Sidebar.tsx` のモバイルバックドロップ（`z-40`）や各種モーダルとの `z-index` 階層が競合しないよう整理する。
- `useDismissableLayer` を利用する他のドロップダウンメニュー（`SidebarWorkspaceSection` 等）へ同様の排他制御を適用するか、コンテキストメニュー固有のバックドロップとするかを切り分ける。

> [!NOTE]
> 付箋コンテキストメニュー側の長押し競合対策については [note_context_menu_text_selection_and_copy.md](./note_context_menu_text_selection_and_copy.md) を参照。
