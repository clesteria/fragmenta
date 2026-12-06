# NoteDetailModal の実態に即した名称変更（NoteWriteModal 等）

## 概要

作成・編集専用モーダルである [NoteDetailModal.tsx](../../src/components/modal/NoteDetailModal.tsx) のコンポーネント名・ファイル名を、実態（作成・編集用途）に即した `NoteWriteModal`（または `NoteEditorModal`）へ改名し、閲覧専用の [NoteChainFocusModal.tsx](../../src/components/modal/NoteChainFocusModal.tsx) との役割境界を明確にする。

## 現状と課題

- [src/App.tsx](../../src/App.tsx) および [src/components/modal/AppModals.tsx](../../src/components/modal/AppModals.tsx) において、カードの閲覧（`mode: 'focus'`）は [NoteChainFocusModal.tsx](../../src/components/modal/NoteChainFocusModal.tsx) が担っており、[NoteDetailModal.tsx](../../src/components/modal/NoteDetailModal.tsx) は新規作成・編集（`mode: 'create' | 'edit'`）時のみ呼び出されている。
- `Detail` という名称が閲覧用モーダルと誤認されやすく、設計・実装時の認知負荷になっている。

## 対応方針

- `NoteDetailModal` を `NoteWriteModal` 等へリネームし、[AppModals.tsx](../../src/components/modal/AppModals.tsx)・[App.tsx](../../src/App.tsx)・周辺ドキュメント（[docs/design_spec.md](../design_spec.md) 等）の参照を更新する。
- 変更後に `npm test`・`npm run build`・`npm run lint` がパスすることを確認する。
