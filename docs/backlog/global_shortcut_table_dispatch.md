# グローバルショートカットのテーブル駆動ディスパッチ化

- **想定区分（目安）**: PATCH

## 概要

`src/hooks/useGlobalShortcuts.ts` の `dispatchGlobalShortcut` にある条件分岐を宣言的なキーマップテーブルへ整理し、`ShortcutHelpModal.tsx` 等とのキーバインド定義の二重管理を減らす。

## 現状と課題

- `src/hooks/useGlobalShortcuts.ts`（約 490 行）の `dispatchGlobalShortcut` は、`modKey`・`isShift`・`isSidebarRegion`・`isReadOnly` などの組み合わせが `if` / `switch` のネストで記述されており、ショートカット追加・変更時に条件漏れが起きやすい。
- キー割り当てと `src/components/modal/ShortcutHelpModal.tsx`（および `sampleData.ts` の案内）が別々に管理されており、`version-close` スキルで毎回手動点検している。

## 対応方針

- 「キー・修飾キー・対象リージョン・`readOnly` 可否・コマンド ID」を宣言的な定義配列として持ち、`dispatchGlobalShortcut` はそのテーブルを走査して実行するテーブル駆動（Table-driven Dispatch）へ整理する。
- 表示ラベルや i18n 文言まで 1 配列に押し込むと肥大化するため、表示文言はコマンド ID から参照する形で分離する。
- `src/hooks/useGlobalShortcuts.test.ts` で既存すべてのショートカットおよびリージョン・`readOnly`・修飾キーの挙動が維持されることを確認する。
