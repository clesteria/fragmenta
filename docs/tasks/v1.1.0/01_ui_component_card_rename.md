# Task 01: UI コンポーネント層の `Note` → `Card` リネーム

## 目的

UI 表現は `Card`、データモデル・永続化は `Note` とするレイヤ分離方針に基づき、`src/components/` 配下のコンポーネントファイル名・コンポーネント識別子を `Card` ベースへ統一する。後続の英語化タスク（Task 02〜05）が統一された命名の上で進行できるよう、本タスクを `v1.1.0` の先頭として実施する。

## 要件・仕様

- **レイヤ境界の定義**
  - **UI 層（`src/components/`）**: ファイル名およびコンポーネント名を `Card` へリネームする。
  - **データ・ストア・フック層（`src/types/`, `src/domain/`, `src/repositories/`, `src/storage/`, `src/stores/`, `src/hooks/`）**: 永続化データ・ドメインモデルとの一貫性を保つため、`Note` / `notes` のまま維持する。
- **リネーム対象ファイル**
  - [NoteCard.tsx](../../../src/components/masonry/NoteCard.tsx) → `src/components/masonry/CardItem.tsx`（コンポーネント名 `CardItem`）
  - [NoteChainUnit.tsx](../../../src/components/masonry/NoteChainUnit.tsx) → `src/components/masonry/CardChainUnit.tsx`
  - [SingleNoteActionFabs.tsx](../../../src/components/ui/SingleNoteActionFabs.tsx) → `src/components/ui/SingleCardActionFabs.tsx`
  - [noteColors.ts](../../../src/components/noteColors.ts) → `src/components/cardColors.ts`
  - `src/components/modal/` 配下の `Note*` ファイル（`NoteWriteModal.tsx`, `NoteChainFocusModal.tsx`, `NoteSortOrderModal.tsx`, `NoteBodyEditor.tsx`, `NoteImageSection.tsx`, `NoteLinksSection.tsx`, `NoteRelatedSection.tsx`, `NoteTagEditor.tsx`, `NoteWriteBanners.tsx`, `NoteWriteHeader.tsx`）→ `Card*`
- **参照・規約の更新**
  - `src/App.tsx`・`src/components/` 内の import と JSX 参照をすべて更新する。
  - [AGENTS.md](../../../AGENTS.md) または [design_spec.md](../../design_spec.md) に「データ層は `Note`、UI 層および画面表記は `Card` とする」旨の命名境界を明記する。

## 完了条件

- `src/components/` 配下のファイル名・コンポーネント名に `Note`（UI コンポーネント由来の名称）が残っていないこと。
- データ層の型・ストア・永続化キー（`notes`）および URL パラメータ互換性が維持されていること。
- `npm test`、E2E テスト、および `npm run build` がパスすること。
