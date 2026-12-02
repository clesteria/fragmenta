# 付箋カード長押しによるフォーカスビュー移行機能の削除

> [!NOTE]
> 代替となる PC 向けショートカットは [focus_view_shortcut_key.md](./focus_view_shortcut_key.md)、将来的なゲームパッド対応は [focus_navigation_and_gamepad_support.md](./focus_navigation_and_gamepad_support.md) を参照。

## 概要

付箋カード長押しによるフォーカスビュー移行機能およびこれに起因するインジケーター・抑止処理・関連テストを削除し、操作導線を「タップで選択 → FAB（またはショートカット・メニュー）でフォーカス」へ一本化する。

## 現状と課題

- [NoteCard.tsx](../../src/components/masonry/NoteCard.tsx) の長押し検出（`longPressTimerRef` / `longPressVisualTimerRef` / `didLongPressRef` / `isLongPressing`）や [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx)・[NoteChainUnit.tsx](../../src/components/masonry/NoteChainUnit.tsx)・[App.tsx](../../src/App.tsx) の `onNoteLongPress` 受け渡しが実装を複雑化している。
- 長押し操作が Web 標準のテキスト選択・コンテキストメニューと競合するため、一覧カードでの `select-none touch-callout-none` や `onContextMenu` 抑止、フォーカス遷移直後の選択抑止（`suppressFocusSelection`）などの回避処理が必要になっている。
- [index.css](../../src/index.css) の `.note-long-press-ring-indicator`（`@property --note-long-press-angle` / `@keyframes note-long-press-ring`）は、`prefers-reduced-motion: reduce` 環境では最初から全周明るい静止枠線になり、長押し進捗のフィードバックとして意図通り機能しづらい。

## 対応方針

- [NoteCard.tsx](../../src/components/masonry/NoteCard.tsx)、[NoteChainUnit.tsx](../../src/components/masonry/NoteChainUnit.tsx)、[MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx)、[App.tsx](../../src/App.tsx) から `onLongPress` / `onNoteLongPress`、長押し用タイマー・移動判定・クリック抑止（`didLongPressRef`）、および `suppressFocusSelection` 等の付随処理を削除する。
- [index.css](../../src/index.css) から `@property --note-long-press-angle`、`@keyframes note-long-press-ring`、`.note-long-press-ring-indicator`（`@media (prefers-reduced-motion: reduce)` 内の該当指定を含む）を削除する。
- 一覧カードにおける `select-none touch-callout-none` や `onContextMenu` 抑止のうち、長押しフォーカス移行に起因する不要な制限を解除し、Web 標準のテキスト選択・メニュー操作との整合を取る。
- `useContextMenu` 等で引き続き使用する共通定数・ガード（`LONG_PRESS_DURATION_MS` や `consumeLongPressClick`）は維持しつつ、付箋長押しフォーカス移行に起因する不要コード・テストを整理する。
- ゲームパッド対応時は Web ポインタ長押しとは切り離し、ゲームパッド側の入力として別途設計する前提とする。
