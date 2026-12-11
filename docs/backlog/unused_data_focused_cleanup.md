# 未参照の data-focused 属性の整理

- **想定区分（目安）**: PATCH

## 概要

[ui_semantics_conventions.md](../ui_semantics_conventions.md) の規約（死蔵の禁止：スタイル・スクリプト・テストのいずれからも参照されない `data-*` 属性を置かない）に基づき、現在どこからも参照されていない `data-focused` 属性を整理する。

## 現状と課題

- `src/components/masonry/NoteCard.tsx`（`<article>`）と `src/components/modal/NoteChainFocusModal.tsx`（`<button>`）で `data-focused={... ? 'true' : undefined}` が出力されている。
- 一方で、`src/` の CSS・JS・単体テストおよび `e2e/` のいずれからも `data-focused` は参照されておらず、実際のフォーカス枠表示は別要素の `.note-cursor-beam` クラスで描画されている。

## 対応方針

- 論理フォーカス位置の識別子として CSS・スクリプト・テストから実際に参照する用途があるかを判断する。
- 用途がない場合は `NoteCard.tsx` および `NoteChainFocusModal.tsx` から `data-focused` を削除する。活用する場合は参照先（スタイル起点やフォーカス制御）を明確化する。
