# Task 01: メニュー閉じ制御およびコンテキストメニュー共通基盤の構築

## 目的

ドロップダウンメニューやコンテキストメニューに重複実装されている外クリック・`Escape` キー閉じ制御、長押し判定、およびメニュー描画 UI を共通基盤として切り出し、既存のメニュー実装 4 箇所の挙動と見た目を統一する。

## 要件・仕様

- **メニュー閉じ制御フック（`useDismissableLayer` 等）の新設**
  - メニュー外クリック（`mousedown` / `pointerdown`）および `Escape` キー押下時の閉じる処理を統一する。
  - `SidebarWorkspaceSection.tsx`（`document` 登録）と `NoteCard.tsx`（`window` 登録・`stopImmediatePropagation`）で異なっていたイベント登録対象と伝播停止ルールを統一する。
- **右クリック・長押しコンテキストメニューフック（`useContextMenu<T>` 等）の新設**
  - 開閉状態 `{ target: T; x: number; y: number } | null`、長押しタイマー（450ms・ポインタ移動閾値 8px）、直後 `onClick` 抑止ガード（`didLongPressRef` 相当）、および `onPointerDown` / `onPointerMove` / `onPointerUp` / `onPointerCancel` / `onContextMenu` ハンドラ生成を共通化する。
  - 条件付きでブラウザ標準コンテキストメニューを残すためのオプション（例: `shouldIgnoreContextMenu?: (e: React.MouseEvent) => boolean`）を備える。
- **共通メニュー UI コンポーネント（`ContextMenu` / `ContextMenuItem` 等）の新設**
  - `role="menu"` / `role="menuitem"`、共通スタイル、`createPortal(..., document.body)` による描画、およびメニュー要素の実寸に応じた画面端クランプ（上下左右の補正）を実装する。
- **既存実装の移行**
  - `src/components/layout/SidebarTagList.tsx`、`src/components/layout/SidebarDeckSection.tsx`、`src/components/layout/SidebarWorkspaceSection.tsx`、および `src/components/masonry/NoteCard.tsx`（右上アクションメニューの閉じ制御）を共通基盤へ移行する。

## 完了条件

- 既存のタグ・カラー・デッキの右クリック／長押しコンテキストメニュー、ワークスペース切替メニュー、付箋カード右上メニューの動作が従来通り維持されていること。
- 共通フック／共通 UI に関する単体テストが追加・通過していること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
