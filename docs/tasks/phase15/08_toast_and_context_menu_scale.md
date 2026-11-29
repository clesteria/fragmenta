# Task 08: コンテキストメニュー・トーストのスケール拡大と通知配置整理

## 目的

PC を中心に小さく感じられていたコンテキストメニューおよびトースト通知の視認性・操作性を段階的なスケールアップで改善するとともに、入力を待たない `StatusToast` を画面上側へ分離して下部アクション領域との役割を明確化する。

## 要件・仕様

- **段階的サイズ拡大**
  - `src/components/ui/ContextMenu.tsx`（`ContextMenu` / `MenuItem`）の最小幅・余白・文字サイズ（現行 `min-w-[144px]`・`px-3 py-1.5 text-xs`）を 1 段階拡大する（例：`min-w-[164px]`・`px-3.5 py-2 text-[13px]`）。
  - `src/components/layout/StatusToast.tsx`、`src/components/layout/UndoToast.tsx`、および同じ下部ドック形式のフローティングバー（`src/components/layout/BulkActionBar.tsx`、`src/components/layout/TagManageBar.tsx`、および後続 Task 09 の未同期トースト）は、モバイル時は従来のコンパクトサイズを維持し、PC 表示（`md:` 以上）でコンテキストメニューよりさらに 1 段階大きいスケール（例：`md:px-4.5 md:py-2.5 md:text-sm`、ボタン・アイコンも追従）へ拡大する。
- **`StatusToast` の画面上部配置**
  - `StatusToast` は入力を待たない自動消去通知として画面上側中央（`top-4` 付近、`pointer-events-none` 維持）へ移動する。
  - これに伴い `StatusToast` の `liftAboveBulkBar` prop を廃止し、`App.tsx` 側の呼び出しを整理する。

## 完了条件

- `ContextMenu` とトースト（`StatusToast` / `UndoToast`）が意図した段階的サイズ感で表示されること。
- `StatusToast` が画面上側中央に表示され、背後のヘッダー・モーダル操作を阻害しないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
