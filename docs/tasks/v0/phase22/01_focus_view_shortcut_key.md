# Task 01: 付箋選択中の f キーによるフォーカスビュー移行ショートカット

## 目的

PC 操作において、単一付箋を選択した状態で `f` キーを押下するとフォーカスビューへ移行できるキーボードショートカットを追加し、長押し廃止後もキーボード操作から直接フォーカスビューを開けるようにする。

## 要件・仕様

- **グローバルショートカットの追加（[src/hooks/useGlobalShortcuts.ts](../../../../src/hooks/useGlobalShortcuts.ts), [src/App.tsx](../../../../src/App.tsx)）**
  - `GlobalShortcutHandlers` / `UseGlobalShortcutsOptions` / `GlobalShortcutContext` にフォーカスビュー起動用のハンドラおよび可否判定フラグを追加する。
  - 単一付箋選択時など FAB のフォーカス操作が有効な条件（編集可能・読み取り専用を問わず、単一付箋または単一チェーン先頭を対象にできる条件を整理）で `f` キー（修飾キーなし）押下時にフォーカスビューを開く。
  - テキスト入力要素（`input` / `textarea` / `select` / `contentEditable`）フォーカス時やモーダル・オーバーレイ表示中は既存のショートカット抑止ルールに従い発火させない。
- **ショートカットヘルプへの追記（[src/components/modal/ShortcutHelpModal.tsx](../../../../src/components/modal/ShortcutHelpModal.tsx)）**
  - ショートカット一覧モーダルに `f` キーによるフォーカスビュー移行の説明を追加する。
- **単体テストの追加（[src/hooks/useGlobalShortcuts.test.ts](../../../../src/hooks/useGlobalShortcuts.test.ts)）**
  - `f` キーでの発火条件および抑止条件（未選択時・複数選択時・入力欄フォーカス時・オーバーレイ表示時等）のテストを追加する。

## 完了条件

- 付箋を単一選択した状態で `f` キーを押下すると対象付箋のフォーカスビューが開くこと。
- 入力欄フォーカス中やモーダル表示中、対象未選択・複数選択時は `f` キーで誤動作しないこと。
- `ShortcutHelpModal` に `f` キーのショートカットが表示されること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
