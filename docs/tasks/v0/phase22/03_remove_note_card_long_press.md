# Task 03: 付箋カード長押しによるフォーカスビュー移行機能の削除

## 目的

付箋カード長押しによるフォーカスビュー移行機能およびこれに起因するインジケーター・選択抑止・関連処理を削除し、操作導線を「タップで選択 → FAB（または `f` キー・メニュー）でフォーカス」へ一本化する。

## 要件・仕様

- **長押しイベント・状態の削除（[src/components/masonry/NoteCard.tsx](../../../../src/components/masonry/NoteCard.tsx), [src/components/masonry/NoteChainUnit.tsx](../../../../src/components/masonry/NoteChainUnit.tsx), [src/components/masonry/MasonryGrid.tsx](../../../../src/components/masonry/MasonryGrid.tsx), [src/App.tsx](../../../../src/App.tsx)）**
  - `onLongPress` / `onNoteLongPress` props の受け渡しおよび呼び出しを削除する。
  - `NoteCard.tsx` の長押し用タイマー（`longPressTimerRef` / `longPressVisualTimerRef`）、移動閾値判定（`longPressOriginRef`）、クリック誤爆抑止（`didLongPressRef`）、インジケーター状態（`isLongPressing`）、および `suppressFocusSelection` 関連処理を削除する。
  - 一覧カードにおける `select-none touch-callout-none` や長押しコンテキストメニュー抑止のうち、長押しフォーカス移行に起因する不要な制限を解除し、Web 標準のテキスト選択・メニュー操作との整合を取る。
- **長押しインジケーター CSS の削除（[src/index.css](../../../../src/index.css)）**
  - `@property --note-long-press-angle`、`@keyframes note-long-press-ring`、`.note-long-press-ring-indicator`、および `@media (prefers-reduced-motion: reduce)` 内の該当ルールを削除する。
- **共通ユーティリティ・テストの整理**
  - `useContextMenu` 等で引き続き使用する `LONG_PRESS_DURATION_MS` や `consumeLongPressClick` は維持し、付箋長押しフォーカス移行にのみ紐づく不要コード・テストを削除・更新する。

## 完了条件

- 付箋カードを長押ししてもリングインジケーターが表示されず、フォーカスビューへ遷移しないこと。
- 付箋のタップによる選択、FAB / `f` キー / コンテキストメニューからのフォーカスビュー移行が正常に動作すること。
- 一覧上の付箋テキスト選択や標準コンテキストメニュー等、長押し抑止の解除による副作用・回帰がないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
