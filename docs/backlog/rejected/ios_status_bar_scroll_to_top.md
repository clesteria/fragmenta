# iOS ステータスバー／ノッチタップによるメインカラムのトップスクロール対応

## 概要

iOS Safari などでステータスバー（ノッチ／Dynamic Island 周辺）をタップした際に、メインカラム（Card 一覧）を先頭へスクロールさせる対応を検討した。

## 仕組み

- iOS Safari（WebKit）のステータスバータップによるトップスクロールは、OS がドキュメントルート（`html` / `body` / `window`）のスクロールコンテナに対して発火する仕組みになっている。
- 現在の Fragmenta は `src/App.tsx` でルートを `flex h-dvh w-screen overflow-hidden`、`<main>` を `overflow-hidden` とし、内側の `<div data-notes-scroll-container="" class="notes-scroll-container flex-1 overflow-y-auto">` をスクロールさせているため、OS のステータスバータップには反応しない。
- ステータスバー領域のタップイベントは Web コンテンツへ届かないため、内側 `div` スクロールのまま JavaScript で同等の挙動を擬似再現する確実な手段はない。

## 想定される実現方法と変更箇所

メインカラムのみを対象に標準のトップスクロールを効かせるには、メインカラムをドキュメントスクロール（`window` スクロール）へ戻す必要がある。

- `src/App.tsx`: ルートおよび `<main>` の `h-dvh overflow-hidden` を外し、ヘッダーを `sticky top-0` に変更、Card 一覧コンテナの `overflow-y-auto` を解除する。
- `src/components/layout/Sidebar.tsx`: PC 側の `md:static` を `md:sticky md:top-0` とし、`md:h-dvh` 等で高さを固定して内部スクロール（`overflow-y-auto`）を独立維持する（モバイルは既存の `fixed` ドロワーのまま）。
- `src/index.css`: `.notes-scroll-container` に設定している `scrollbar-gutter: stable both-edges` の移設または見直し。
- `src/components/masonry/MasonryGrid.tsx`: `scrollItemIntoView` が `[data-notes-scroll-container]` の `scrollTop` を直接書き換えているため、`window` スクロール（`sticky` ヘッダー高の考慮含む）への変更が必要。
- `e2e/note-crud.spec.ts`: `data-testid="notes-scroll-container"` を参照している箇所の確認・追従。

## 棄却理由（実装しない背景）

ドキュメントスクロール化による以下の副作用・トレードオフが、iOS のステータスバータップ対応で得られるメリットを上回るため見送る。

- PC 環境でスクロールバーがウィンドウ右端全体に出るレイアウトへ変化し、`sticky` ヘッダー下端のフェードや `z-index` 重なり、`scrollbar-gutter` の効き方を含めて再調整が必要になる。
- iOS Safari でのアドレスバー伸縮との相性や、モーダル・ドロワー表示中の背面スクロール抑止など、既存のアプリシェル構造（`h-dvh overflow-hidden`）で安定している挙動への影響検証コストが高い。
- 既存の `MasonryGrid` のスクロール制御ロジックや E2E テストの前提もドキュメントスクロール基準へ変更する必要があり、局所的な修正では済まない。
