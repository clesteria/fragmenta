# Task 03: 未参照の data-focused 属性の整理

## 目的

[ui_semantics_conventions.md](../../../docs/ui_semantics_conventions.md) 第1部 1.2（死蔵の禁止）に基づき、現在どこからも参照されていない `data-focused` 属性を整理する。

## 要件・仕様

- **参照実態の確認と整理（[NoteCard.tsx](../../../src/components/masonry/NoteCard.tsx)、[NoteChainFocusModal.tsx](../../../src/components/modal/NoteChainFocusModal.tsx)）**
  - スタイル・スクリプト・テストのいずれからも `data-focused` を参照する用途がない場合は、両コンポーネントから `data-focused` 属性を削除する。
  - 論理フォーカス位置の識別や `.note-cursor-beam` 等の制御起点として実際に活用する場合は、参照先を明確化して死蔵状態を解消する。

## 完了条件

- `src/` 内に CSS・JS・テストのいずれからも参照されない `data-focused` が残っていないこと。
- キーボードフォーカス移動および視覚カーソル表示の挙動が維持されること。
- `npm test`、`npm run lint`、`npm run build`、および `npx playwright test` がパスすること。
