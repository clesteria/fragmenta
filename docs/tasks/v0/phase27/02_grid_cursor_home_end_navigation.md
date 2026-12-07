# Task 02: グリッドカーソル表示時の Home / End キー移動対応

## 目的

メイン領域のグリッドカーソルがアクティブ（表示状態）なときに `Home` / `End` キーを押下した場合、単なるスクロールではなくカーソルを現在セクションの先頭・末尾の付箋へ移動できるようにする。カーソル非表示時は従来どおりブラウザ標準のスクロール操作に任せる。

## 要件・仕様

- **`Home` / `End` キーハンドリングの追加**
  - [useGlobalShortcuts.ts](../../../../src/hooks/useGlobalShortcuts.ts)（および [logicalFocus.ts](../../../../src/hooks/logicalFocus.ts) / [App.tsx](../../../../src/App.tsx)）にて、グリッドカーソルが表示中（`logicalFocus.region === 'main' && logicalFocus.isVisible`）のときのみ `Home` / `End` を捕捉し、`preventDefault()` のうえでカーソル移動および `scrollItemIntoView` を実行する。
  - カーソル非表示時は捕捉せず、ブラウザ標準のスクロール動作を妨げない。
- **セクション境界および無限スクロールの仕様**
  - **セクション境界**: ピン留めセクションと通常セクションを跨がず、現在カーソルが属するセクション（ピン留め内または通常内）内で、`Home` は先頭（一番左上）、`End` は表示中範囲内で一番右下（右側優先：最右列の最下段）の付箋へ移動する（既に該当位置にある場合はその場に留まる）。
  - **無限スクロール未ロード時**: `End` キー押下時に未ロード分の強制展開は行わず、ロード済み・表示中範囲内で一番右下の付箋へ移動する。
- **ヘルプ・設計書・テストの同期**
  - [ShortcutHelpModal.tsx](../../../../src/components/modal/ShortcutHelpModal.tsx) および [design_spec.md](../../../design_spec.md) へ `Home` / `End` 操作を追記する。
  - [useGlobalShortcuts.test.ts](../../../../src/hooks/useGlobalShortcuts.test.ts) 等へ単体テストを追加する。

## 完了条件

- カーソル表示中に `Home` / `End` で現在セクションの先頭（一番左上）・表示中範囲の一番右下の付箋へカーソル移動とスクロール追従が行われること。
- カーソル非表示中は従来通りブラウザ標準のスクロールが動作すること。
- `npm test` および `npm run build` がパスすること。
