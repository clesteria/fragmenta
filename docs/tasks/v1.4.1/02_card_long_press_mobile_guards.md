# Task 02: カード長押し時のモバイル選択抑止・画像上長押し対応

## 目的

一覧カードの長押し（選択＋選択モード遷移）について、オミット直前（`21b76a9`）に備わっていたモバイル向けの抑止ガードと操作性を現在の `CardItem.tsx` 実装へ揃える。

## 要件・仕様

- **操作仕様の統一**
  - カードの画像以外のタップ・クリック: フォーカス
  - 画像サムネイルのタップ・クリック: 画像拡大（Lightbox 表示）
  - 画像部分を含むカードの長押し: そのカードを選択＋選択モード遷移
- **通常時および長押し中の選択・コールアウト抑止（[CardItem.tsx](../../../src/components/masonry/CardItem.tsx) / [index.css](../../../src/index.css)）**
  - 一覧カード `<article>` は通常時から `select-none touch-callout-none` とし、`src/index.css` に `.touch-callout-none`（`-webkit-touch-callout: none`）を復元する（本文コピーはコピーボタンまたはフォーカスビューからの選択で行う）。
  - 長押し成立後からポインタ解放（`pointerup` / `pointercancel` / `touchend` / `touchcancel` / `blur`）までの間、`document.body` に `select-none touch-callout-none` を付与し、`window` で `selectstart` / `click` / `contextmenu` を capture 抑止する（現在の遷移先は選択モードのため、`CardChainFocusModal` 側への `suppressTextSelection` prop は不要）。
  - `CardItem.tsx` の `onContextMenu` で、リンク（`a`）要素以外では `e.preventDefault()` して OS 標準メニューの割り込みを抑止する。
- **ゴーストクリック・離脱ガード（`src/hooks/ghostClickGuard.ts` / [CardItem.tsx](../../../src/components/masonry/CardItem.tsx)）**
  - ポインタ解放後に `ghostClickGuard`（400ms 間、または次の `pointerdown` / `touchstart` / `keydown` まで `click` と遅延 `contextmenu` を capture 抑止）を導入し、単体テストを整備する。
  - `CardItem.tsx` の `onPointerLeave` で `clearLongPress()` を呼ぶ。
- **画像サムネイル上の長押し対応（[CardItem.tsx](../../../src/components/masonry/CardItem.tsx)）**
  - `onPointerDown` の除外判定を `a` および `[data-note-image-trigger]` 以外の `button` に限定する。
  - 画像ボタンの `onClick` でも `didLongPress` を判定・消費して画像拡大の誤起動を防ぐ。
- **対象外**
  - 時計回りリングインジケータ（`LONG_PRESS_VISUAL_DELAY_MS` / `.note-long-press-ring-indicator`）は不要のため復活させない。

## 完了条件

- モバイルで画像部分を含むカードを長押しした際、文字列選択や OS 標準のコンテキストメニュー・ゴーストクリック・画像拡大の誤起動が発生せず選択モードへ遷移すること。
- `ghostClickGuard` の単体テスト、`npm test` および `npm run build` がパスすること。
