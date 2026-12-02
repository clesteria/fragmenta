# Task 09: モバイル長押しによるフォーカスビュー起動直後のメニュー誤起動防止

## 目的

モバイル端末等で付箋カードを長押しして連結フォーカスビュー（`NoteChainFocusModal`）を起動した際、指の位置がフォーカスビュー内のメニューボタン（`MoreVertical`）と重なっていると、指を離した瞬間のクリックイベントによりコンテキストメニューがそのまま開いてしまう問題を解消する。

## 要件・仕様

- **長押し起動直後のクリック抑止（[src/components/modal/NoteChainFocusModal.tsx](../../../src/components/modal/NoteChainFocusModal.tsx), [src/components/masonry/NoteCard.tsx](../../../src/components/masonry/NoteCard.tsx), [src/App.tsx](../../../src/App.tsx)）**
  - 一覧カードの長押し成立によりフォーカスビューが開かれた直後、ユーザーが指を離すまで（または `pointerup` / `touchend` 直後の合成 `click` が収束する短時間、あるいは既存の `suppressFocusSelection` 解除タイミングと連動して）、フォーカスビュー内のメニューボタンクリックおよび操作メニュー起動を抑止する。
  - 抑止解除後は、フォーカスビュー内のメニューボタンの通常クリック・キーボード操作および右クリックによるメニュー起動が従来通り機能すること。

## 完了条件

- モバイル環境で、フォーカスビューのメニューボタン位置と重なる座標を長押ししてフォーカスビューを起動し、そのまま指を離してもコンテキストメニューが勝手に開かないこと。
- フォーカスビューを開いた後に改めてメニューボタンをタップ／クリックした場合は正常に操作メニューが開くこと。
- `npm test`、`npm run lint`、`npm run build` がパスすること。
