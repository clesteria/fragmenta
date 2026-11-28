# 付箋カードへの右クリック・長押しコンテキストメニュー導入

> [!NOTE]
> メニューの外クリック・`Escape` 閉じ制御の共通化は [dismissable_menu_hook.md](./dismissable_menu_hook.md) と連携して整理する。

## 概要

付箋カード（`NoteCard.tsx`）に対して、右クリック（PC）および長押し（モバイル・タッチ操作）による独自コンテキストメニューの呼び出しを導入する。サイドバーのタグ一覧やデッキ一覧で既に採用している操作体系と揃えることで、アプリ全体の操作一貫性とクイック操作性を高める。

## 現状と課題

- `src/components/masonry/NoteCard.tsx` のアクションメニューは、カード右上の `MoreVertical` ボタンをクリックして開くローカルメニュー（現状は「編集」「ピン留めする／ピン留めを外す」のみ）に限定されている。
- 一方、`src/components/layout/SidebarTagList.tsx` と `src/components/layout/SidebarDeckSection.tsx` では `onContextMenu` と `onPointerDown` / `onPointerMove`（450ms 判定・移動閾値 8px）を組み合わせた右クリック・長押しコンテキストメニューが定着しているものの、両コンポーネントにほぼ同一のロジック（タイマー管理・外クリック／`Escape` クローズ・`fixed z-50` の画面端クランプ描画）が重複して実装されており、共通化されていない。
- 付箋カードはサイドバーの短いリスト項目と異なり、Markdown 本文（テキスト選択・リンク・コードブロック）や内部ボタン（タグ、添付画像、再試行）を内包しているため、ネイティブの右クリックメニュー（コピーやリンク操作）や画面スクロール・カードクリックとの競合整理が必要になる。また、`NoteCard.tsx` はホバー時の移動や FLIP アニメーション（`MasonryGrid.tsx`）、連結カードの `z-index` スタッキングコンテキストを持つため、カード内のローカル配置では描画位置ずれや重なり順の問題が起きやすい。

## 対応方針

- **コンテキストメニューの共通化・抽象化（ロジック層＋UI 層）**:
  - ロジック層（例: `useContextMenu<T>` フック）として、開閉状態 `{ target: T; x: number; y: number } | null`、外クリック・`Escape` クローズ、長押しタイマー（450ms・移動閾値 8px）と直後クリック抑止ガード（`didLongPressRef` 相当）、および `onPointerDown` / `onPointerMove` / `onPointerUp` / `onPointerCancel` / `onContextMenu` ハンドラ生成を共通化する。
  - UI 層（例: `ContextMenu` / `ContextMenuItem` コンポーネント）として、`role="menu"` / `role="menuitem"`、共通スタイル、メニュー要素の実寸に応じた画面端クランプを共通化し、`createPortal(..., document.body)` による描画で `transform` やスタッキングコンテキストの影響を回避できるようにする。
  - 既存の `SidebarTagList.tsx` および `SidebarDeckSection.tsx` もこの共通基盤へ置き換える（フェーズタスク化時のスコープに応じて、共通化タスクと付箋カード導入タスクへの分割も検討する）。
- **付箋カード固有の制御・メニュー設計**:
  - テキスト選択中の右クリックや本文内リンク（`<a>`）上の右クリックなど、ブラウザ標準メニューと競合しやすいケースの扱い（条件付きでネイティブメニューを残すオプション、または「本文をコピー」等のメニュー項目追加）を設計時に確定する。
  - `isReadOnly`（閲覧専用モード）および `isSelectionMode`（一括選択モード）ではメニュー呼び出しを無効化する現行仕様を維持する。
  - 既存の右上 `MoreVertical` ボタンとの共存・統合方針、およびメニュー項目（編集、ピン留め切替、複数選択の開始、削除など）の過不足を整理し、テストおよび実機でのタッチ／マウス操作確認を行う。
