# Task 06: Save・Undo ショートカットの標準キー割り当て変更

- **区分**: PATCH

## 目的

グローバルショートカットの同期保存（Save）と元に戻す（Undo）について、独自のワンキー割り当て（`p` / `u`）から一般的なキーバインド（`Cmd/Ctrl + S` / `Cmd/Ctrl + Z`）へ変更し、操作の直感性を高める。

## 要件・仕様

- **グローバルショートカット変更（`src/hooks/useGlobalShortcuts.ts`）**
  - `shouldHandleGlobalShortcut` で `modKey`（`Cmd` / `Ctrl`）併用時に `a` に加えて `s` および `z` をハンドリング対象として許可する。
  - `dispatchGlobalShortcut` の `modKey` 分岐にて以下を処理する（`Shift` 併用時は無効とし、`isEditableTarget` や `hasOverlayOpen` 時は従来通りブラウザ／モーダル側の挙動を優先する）：
    - `s`（`Cmd/Ctrl + S`）: `!isReadOnly && context.canSyncPending && handlers.onSyncPending` の場合に同期保存を実行し、`true` を返す（なお、未同期変更がない場合や読み取り専用時でもブラウザの「ページを保存」ダイアログ誤爆を防ぐため、`Cmd/Ctrl + S` の `preventDefault` 方針を明確化してテストする）。
    - `z`（`Cmd/Ctrl + Z`）: `context.canUndo && handlers.onUndo` の場合に Undo を実行し、`true` を返す（無修飾の単一キー `z`＝論理フォーカス選択トグルとは競合しない）。
  - 旧ワンキー割り当て（`p` / `u`）を削除する。
- **ショートカットヘルプ更新（`src/components/modal/ShortcutHelpModal.tsx`）**
  - `Undo last delete` のキー表記を `u` から `Cmd / Ctrl + Z`、`Save unsynced changes` のキー表記を `p` から `Cmd / Ctrl + S` へ更新する。
- **単体テスト更新（`src/hooks/useGlobalShortcuts.test.ts`）**
  - `Cmd/Ctrl + S`・`Cmd/Ctrl + Z` の動作、`Shift` 併用・入力欄フォーカス時の非干渉、単一キー `z` との共存、旧 `p` / `u` の無効化をテストする。

## 完了条件

- 一覧画面で `Cmd/Ctrl + S` により未同期変更の保存、`Cmd/Ctrl + Z` により Undo が実行でき、編集入力中の `Cmd/Ctrl + Z` や単一キー `z` と競合しないこと。
- `ShortcutHelpModal` の表記が最新のショートカットと一致していること。
- `npm test` および `npm run build` がパスすること。
