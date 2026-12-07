# Task 09: モバイル長押しによるフォーカスビュー起動直後のメニュー誤起動防止

## 目的

モバイル端末等で付箋カードを長押しして連結フォーカスビュー（`NoteChainFocusModal`）を起動した際、指の位置がフォーカスビュー内のカードやメニューボタンと重なっていると、押下継続中や指を離した瞬間の `contextmenu` / 合成 `click` イベントがフォーカスビュー内の `NoteCard` へ伝播し、コンテキストメニューがそのまま開いてしまう問題を解消する。

## 要件・仕様

- **長押し起動直後の `contextmenu` / `click` 伝播抑止（[src/App.tsx](../../../../src/App.tsx), [src/hooks/ghostClickGuard.ts](../../../../src/hooks/ghostClickGuard.ts)）**
  - 一覧カードの長押し成立によりフォーカスビューが開かれた直後（`suppressFocusSelection` 有効中）、`window` のキャプチャフェーズで `contextmenu` と `click` の `preventDefault()` に加えて `stopPropagation()`（および `stopImmediatePropagation()`）を行い、フォーカスビュー内の `NoteCard`（`onContextMenu` / メニューボタン `onClick`）への貫通を防ぐ。
  - 指を離した後（`pointerup` / `touchend`）も短時間（最大 `400ms`、または次の `pointerdown` / `touchstart` / `keydown` まで）遅延 `contextmenu` と合成 `click` を抑止する。
  - 抑止解除後は、フォーカスビュー内のメニューボタンクリック・キーボード操作および右クリックによるメニュー起動が従来通り機能すること。

## 完了条件

- モバイル環境で、フォーカスビューのメニューボタン位置と重なる座標を長押ししてフォーカスビューを起動し、そのまま指を離してもコンテキストメニューが勝手に開かないこと。
- フォーカスビューを開いた後に改めてメニューボタンをタップ／クリックした場合は正常に操作メニューが開くこと。
- `npm test`、`npm run lint`、`npm run build` がパスすること。
