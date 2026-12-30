# Tauri デスクトップ版の OS メニューバー連携

- **想定区分（目安）**: MINOR

## 概要

Tauri デスクトップ実行時に、WebView 内の既存メニュー（右上メニュー等）を丸ごと移動するのではなく、単発の主要操作を OS 標準メニューバーからも呼び出せるようにする。

## 現状と課題

- 現状の `src-tauri/src/lib.rs` ではアプリ固有の OS メニューバーを定義しておらず、Tauri 標準メニューのみが表示される。
- macOS では画面上端のメニューバーを非表示にできず、標準ショートカット（`Cmd+Q` / `Cmd+C` / `Cmd+V` / `Cmd+X` / `Cmd+A` / `Cmd+Z` 等）を維持するためにもメニュー構成自体を残す必要がある。
- 一方、右上メニュー（`src/components/layout/TopActionBar.tsx`）には切り替え UI（Grid/List・Theme・Locale・Accent Color）や状態表示が混在しており、すべてを OS メニューバーへ移動すると双方向同期や表現力の面で保守コストが高い。

## 対応方針

- `PredefinedMenuItem` による標準メニュー（`Quit` / `Hide` / `Cut` / `Copy` / `Paste` / `Select All` / `Undo` / `Redo` / `Window` 等）はそのまま維持し、OS 標準ショートカットを壊さない。
- アプリ固有の単発アクション（例: `About`、`New Card`、`Export`、`Import`、`Export all workspaces`、`Sync now` 等）をメニュー項目として追加し、クリック時は Rust → WebView へイベント通知して既存ハンドラを呼び出す構成とする。
- メニュー項目の有効・無効状態を JS 側の状態（Read-only・認証・同期中等）と常時双方向同期することは避け、実行可否の判定は JS 側ハンドラに委ねる。
- Web 版の UI・操作経路および右上メニュー内の切り替え UI はそのまま維持する。
- macOS（画面上端のグローバルメニューバー）と Windows / Linux（ウィンドウ内メニューバー）それぞれの表示・操作を確認する。
