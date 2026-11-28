# Task 01: メニュー閉じ制御およびコンテキストメニュー共通基盤の構築

## 目的

ドロップダウンメニューやコンテキストメニューに重複実装されている外クリック・`Escape` キー閉じ制御、長押し判定、およびメニュー描画 UI を共通基盤として切り出し、既存のメニュー実装 4 箇所の挙動と見た目を統一する。

## 要件・仕様

- **メニュー閉じ制御フック（`useDismissableLayer` 等）の新設**
  - メニュー外クリック（`mousedown`）および `Escape` キー押下時の閉じる処理を統一する。
  - `window` の `keydown`（capture フェーズ）で `Escape` を検知し、メニューを閉じた際に `stopImmediatePropagation()` でイベントを消費する仕様に統一し、メニュー表示中の `Escape` で背後のモーダル等へ伝播しないようにする。
- **右クリック・長押しコンテキストメニューフック（`useContextMenu<T>` 等）の新設**
  - 開閉状態 `{ target: T; x: number; y: number } | null`、長押しタイマー（450ms・ポインタ移動閾値 8px）、直後 `onClick` 抑止ガード（`didLongPressRef` 相当）、および `onPointerDown` / `onPointerMove` / `onPointerUp` / `onPointerCancel` / `onContextMenu` ハンドラ生成を共通化する。
  - 条件付きでブラウザ標準コンテキストメニューを残すためのオプション（例: `shouldIgnoreContextMenu?: (e: React.MouseEvent) => boolean`）を備える。
- **共通メニュー UI コンポーネント（`ContextMenu` / `MenuItem` 等）の新設**
  - 座標指定型メニュー向けの `ContextMenu`（`role="menu"`、`createPortal(..., document.body)`、メニュー要素の実寸に応じた画面端クランプ補正）を実装する。
  - メニュー項目ボタン（`MenuItem`: `role="menuitem"`、通常／danger バリアント、アイコン＋ラベルの統一スタイル）を切り出し、座標指定型メニューと通常のドロップダウンメニューの双方で項目 UI を再利用できるようにする。
  - メニューコンテナの表面スタイル（枠線・角丸・背景色・影）も共通トークン・クラスで揃える。
- **既存実装の移行**
  - `src/components/layout/SidebarTagList.tsx` / `src/components/layout/SidebarDeckSection.tsx`: `useContextMenu` + `ContextMenu` + `MenuItem` へ移行する。
  - `src/components/layout/SidebarWorkspaceSection.tsx`: トリガーボタン基準のドロップダウン配置と独自リスト構造（ラジオ選択・区切り線・管理ボタン）は維持しつつ、閉じ制御（`useDismissableLayer`）およびコンテナ外枠スタイルを共通仕様へ統一する。
  - `src/components/masonry/NoteCard.tsx`: 右上アクションメニューの閉じ制御（`useDismissableLayer`）およびメニュー枠・メニュー項目（`MenuItem`）の共通 UI 化をここで実施する（右クリック・長押しによる呼び出し化は Task 03 で実施）。

## 完了条件

- 既存のタグ・カラー・デッキの右クリック／長押しコンテキストメニュー、ワークスペース切替メニュー、付箋カード右上メニューの動作が従来通り維持されていること。
- Node 環境の Vitest で検証可能な純粋 TypeScript ロジック（画面端クランプ計算、長押し判定・移動閾値・クリック抑止、閉じ判定等）の単体テストが追加・通過していること（UI テスト基盤の新規導入は本タスクの対象外）。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
