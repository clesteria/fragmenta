# Task 01: グローバルショートカットキー追加（同期・Undo・テーマ切替）

## 目的

外部ストレージへの変更同期（push）、削除直後のアンドゥ、カラーテーマ切り替えをキーボードから素早く実行できるよう、グローバルショートカットキーを追加する。

## 要件・仕様

- **変更を同期（push）ショートカット `P`**
  - `src/hooks/useGlobalShortcuts.ts` に `P`（`Shift + p`）を追加する。
  - `storageMode === 'remote'` かつ `hasPendingChanges` かつ `!isSyncing` かつ `!isReadOnly` の場合のみ未同期変更の保存（push）を発火する。変更がない場合の pull には割り当てない。
- **アンドゥショートカット `u`**
  - `src/hooks/useGlobalShortcuts.ts` に `u` を追加する。
  - `UndoToast` が表示中（アンドゥ対象が存在し、モーダル／メニューが開いていない通常状態）のみアンドゥ処理を実行する。
- **カラーテーマ切り替えショートカット `C`**
  - `src/hooks/useGlobalShortcuts.ts` に `C`（`Shift + c`）を追加する（小文字 `c` の連結付箋束ね切替と衝突しないよう Shift 併用）。
  - 押下時は `useTheme` の現在の実効テーマ（`resolvedTheme`）を反転し、`light` ↔ `dark` を直接切り替える（閲覧専用モード時も有効）。
- **ヘルプ・テスト更新**
  - `src/components/modal/ShortcutHelpModal.tsx` に `P`・`u`・`C` の説明を追記する。
  - `src/hooks/useGlobalShortcuts.test.ts` に追加キーおよび条件判定の単体テストを追加する。

## 完了条件

- 未同期変更がある外部ストレージ連携時に `P` で変更が保存（push）され、条件外では誤発火しないこと。
- `UndoToast` 表示中に `u` で直前の削除が取り消され、非表示時は何も起きないこと。
- `C` で現在の実効テーマが `light` ↔ `dark` に即座に切り替わること。
- `ShortcutHelpModal` に新ショートカットが表示され、`npm test`、`npm run lint`、および `npm run build` がパスすること。
