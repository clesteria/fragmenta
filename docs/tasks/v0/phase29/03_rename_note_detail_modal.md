# Task 03: NoteDetailModal の実態に即した名称変更（NoteWriteModal）

## 目的

作成・編集専用モーダルである [NoteDetailModal.tsx](../../../../src/components/modal/NoteDetailModal.tsx) のコンポーネント名・ファイル名を、実態（作成・編集用途）に即した `NoteWriteModal` へ改名し、閲覧・共有専用の [NoteChainFocusModal.tsx](../../../../src/components/modal/NoteChainFocusModal.tsx) との役割境界を明確にする。

## 要件・仕様

- **コンポーネント・ファイル名の変更**
  - `src/components/modal/NoteDetailModal.tsx` を `src/components/modal/NoteWriteModal.tsx` へリネームし、エクスポート関数名および Props 型名も `NoteWriteModal` / `NoteWriteModalProps` へ統一する。
- **参照箇所と設計書の更新**
  - [src/components/modal/AppModals.tsx](../../../../src/components/modal/AppModals.tsx) における `lazy` インポート・型参照・JSX 呼び出しを更新する。
  - [docs/design_spec.md](../../../../docs/design_spec.md) の該当記述を `NoteWriteModal.tsx` へ更新する。

## 完了条件

- `NoteDetailModal` の実コード上の参照がすべて `NoteWriteModal` へ置き換わっていること。
- `npm run lint`、`npm test`、および `npm run build` がパスすること。
