# Task 02: Escape キー押下時の既定動作抑止の統一

## 目的

モーダル・メニュー・選択解除等で `Escape` キーを処理した際に `e.preventDefault()` が呼ばれておらず、全画面表示中のブラウザ（Brave / Chromium 等）で `Escape` 押下時に全画面が解除されてしまう事象を解消する。

## 要件・仕様

- **モーダルスタックの `Escape` 処理（[src/hooks/useModalEscape.ts](../../../../src/hooks/useModalEscape.ts)）**
  - `handleGlobalKeyDown` で `defaultModalStack.triggerTopEscape()` が `true` を返した際、`e.stopPropagation()` / `e.stopImmediatePropagation()` に加えて `e.preventDefault()` を呼び出す。
- **閉じ可能レイヤーの `Escape` 処理（[src/hooks/useDismissableLayer.ts](../../../../src/hooks/useDismissableLayer.ts)）**
  - `handleKeyDown` で `e.key === 'Escape'` を捕捉して閉じる際、`e.preventDefault()` を呼び出す。
- **選択解除／タグ整理終了の `Escape` 処理（[src/App.tsx](../../../../src/App.tsx)）**
  - 付箋選択解除・タグ整理終了を行う `Escape` キーハンドラでも、実際に処理を実行した際に `e.preventDefault()` を呼び出す。
- **単体テストの追加**
  - `useModalEscape` / `useDismissableLayer` の `Escape` キーハンドラ判定・消費処理について、`preventDefault()` が呼ばれることを確認する単体テストを追加する。

## 完了条件

- モーダル（フォーカスビュー等）・メニュー・選択解除で `Escape` キーを押下した際、イベントの `preventDefault()` が呼ばれ、通常のフルスクリーン表示中のブラウザが全画面解除されないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
