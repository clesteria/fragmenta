# Task 03: グローバルショートカットのテーブル駆動ディスパッチ化

## 目的

`src/hooks/useGlobalShortcuts.ts` の `dispatchGlobalShortcut` にある条件分岐を宣言的なキーマップテーブルへ整理し、`ShortcutHelpModal.tsx` 等とのキーバインド定義の二重管理を減らす。あわせて、将来のゲームパッド対応（[gamepad_support.md](../../backlog/pending/gamepad_support.md)）やキー再割り当てに耐えるよう、コマンド ID を軸に入力トリガー定義と表示メタデータを分離する。

## 要件・仕様

- **コマンド ID 軸のテーブル駆動設計**
  - 「キー・修飾キー・対象リージョン・`readOnly` 可否・コマンド ID」を宣言的な定義配列として持ち、`dispatchGlobalShortcut` はそのテーブルを走査して実行するテーブル駆動（Table-driven Dispatch）へ整理する。
  - 将来のゲームパッド対応（入力デバイス別のボタン割り当て・ヒント差し替え）およびキー再割り当て（リバインド）を見越し、コマンド ID（抽象アクション）を軸に入力トリガー定義と表示メタデータを分離する。
  - 表示ラベルや i18n 文言は 1 配列に押し込まず、コマンド ID から参照する形で分離する。
- **対象範囲の整理**
  - `dispatchGlobalShortcut` の実行テーブル自体は単一キーディスパッチに集中させる。
  - 実行経路が外のキー（`y, y` の連続入力、`Cmd/Ctrl+Enter` のエディタ送信、FocusView / 検索バー固有のキー）は別スコープ（例: `scope: 'global' | 'focus' | 'editor' | 'sequence'`）のメタデータとして同じコマンド体系にぶら下げる。
- **例外挙動と修飾キー連動**
  - `Cmd/Ctrl+S`・`Cmd/Ctrl+Shift+D` のような「実行条件を満たさなくてもブラウザ既定動作を抑止する」ケースは、キー再割り当て時の漏れを防ぐためテーブル定義のフラグ（例: `consumeWhenDisabled: true`）で表現する。
  - `Escape`（`cancel` 失敗時に `onClearFilters` へフォールバックする 2 段処理）は性質が異なるため、テーブルへ押し込まず早期分岐（またはコマンドハンドラ側）で明示的に扱う。
  - `src/hooks/useGlobalShortcuts.ts` 内の `MOD_ALLOWED_KEYS` はハードコードを廃止し、テーブルの `modKey: true` エントリから導出する。
- **ヘルプモーダルとの整合**
  - `src/components/modal/ShortcutHelpModal.tsx` がコマンド ID・宣言定義を参照する構成へ整理し、キー割り当てとの二重管理を減らす。
  - 既存のキー割り当て・操作挙動は原則維持する。

## 完了条件

- `dispatchGlobalShortcut` が宣言的なキーマップテーブルを走査して実行する構成になっており、`MOD_ALLOWED_KEYS` がテーブルから導出されていること。
- 実行経路外のキーが別スコープのメタデータとして同じコマンド体系に整理されていること。
- `Cmd/Ctrl+S` / `Cmd/Ctrl+Shift+D` の条件未達時抑止および `Escape` の 2 段フォールバックを含む、既存すべてのショートカット・リージョン・`readOnly`・修飾キーの挙動が `src/hooks/useGlobalShortcuts.test.ts` で維持・パスすること。
- `npm test` および `npm run build` がパスすること。
- `src/hooks/` 変更に伴う対象範囲の `--project=blink` E2E（`e2e/modals-and-shortcuts.spec.ts` 等）がパスすること。
