# Task 03: カード選択モード導入とカーソル時 FAB・選択ショートカットの統一

## 目的

一覧画面における編集可能時のカード操作モデルを「通常モード（シングルクリック＝フォーカス表示）」と「選択モード（長押し／`Cmd / Ctrl + クリック`／カーソル選択／`Cmd + A` で突入）」へ分離し、非選択モードのカーソル用 FAB を単体フルセットへ統一するとともに、カーソル選択ショートカットを `z` から `Space` へ移行する。

## 要件・仕様

- **通常モードと選択モードの明確な分離**
  - **通常モード（未選択時）**: シングルクリック／タップでフォーカスビューを起動する（閲覧専用時と挙動を統一し、トップバーのモード切替スイッチは設けない）。
  - **選択モード突入**: カード長押し（`src/hooks/menuUtils.ts` の `LONG_PRESS_DURATION_MS = 450` / `LONG_PRESS_MOVE_THRESHOLD_PX = 8` を流用し、マウス・タッチ共通のポインタ操作に対応）、`Cmd / Ctrl + クリック`、カーソル上の選択ショートカット、または `Cmd / Ctrl + A`（現在表示中のカードすべて）で選択モードへ移行する。
  - **選択モード中**: シングルクリック／タップ（および `Cmd / Ctrl + クリック`）で選択トグルを行う。`Escape`、メインカラム内のカード外余白クリック（`BulkActionBar` やポップオーバー等の操作 UI を除く）、または選択件数 0 件で通常モードへ自動復帰する。
- **長押し判定とテキスト選択の競合回避**
  - `src/components/masonry/CardItem.tsx` が持つテキスト選択（`select-text` / `hasTextSelectionWithin`）やスクロール操作を阻害しないよう、ポインタ移動閾値（`hasExceededMoveThreshold`）を超えた場合に長押しタイマーをキャンセルする判定を導入する。
- **FAB 構成の統一と役割整理**
  - `SingleCardActionFabs`（`src/components/ui/SingleCardActionFabs.tsx`）はフォーカスビューおよび非選択モードのカーソル表示時のみで使用し、カーソル表示時も単体向け操作のフルセット（Focus / Share / Link / Copy / Pin / Delete / Edit およびショートカット `Enter` / `s` / `1`〜`4` / `e`）に統一する。
  - 選択モード中の `BulkActionBar`（`src/components/layout/BulkActionBar.tsx`）は 1 件選択時も含めて一括操作（タグ追加・タグ削除・色変更・ピン留め・削除）へ完全統一し、単独選択＋カーソル移動時の操作対象のねじれを解消する。
- **選択ショートカットの `z` → `Space` 移行**
  - `src/hooks/useGlobalShortcuts.ts` の `dispatchGlobalShortcut` における `toggleSelect` トリガーを `'z'` から `' '`（`Space`）へ変更する。
  - `isInteractiveElementTarget` 時およびカーソル非表示時は `false` を返し、ボタン／リンク操作やブラウザ標準の `Space` スクロールを妨げない。
  - `ShortcutHelpModal.tsx` および関連ドキュメント・単体テスト・E2E テストを更新する。

## 完了条件

- 通常モードでのシングルクリックでフォーカスビューが開き、長押し／`Cmd + クリック`／`Space`／`Cmd + A` で選択モードへ移行・解除できること。
- 非選択時のカーソル FAB で単体フル操作が利用でき、選択モード中の `BulkActionBar` との操作対象のねじれがないこと。
- `Space` による選択トグルおよび `ShortcutHelpModal.tsx` の表記が更新されていること。
- 単体テスト・E2E テストが更新され、`npm test`・`npm run build`・`npm run lint` がパスすること。
