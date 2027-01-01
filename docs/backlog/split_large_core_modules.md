# 大規模中核ファイルの段階的責務分割

- **想定区分（目安）**: OTHER

## 概要

900 行超に達している中核ファイル群について、LLM や開発者が 1 回の変更で全契約を保持しやすくするため、次にまとまった改修が入るタイミングで対象ファイルごとに単独の分割タスクを切って整理する。

> [!NOTE]
> `src/storage/kvStore.ts`（分割前 1,503 行）は `v1.9.3` Task 06 で `settingsSchema.ts`・`settingsMerge.ts`・`kvStore.ts` に分割済み。`src/stores/workspacesStore.ts` と `src/repositories/byosNoteRepository.ts` は `v1.9.6` の Task 01・02 へ切り出し済み。`src/App.tsx` のオーケストレーション責務の過分割については [app_tsx_responsibility_split.md](./rejected/app_tsx_responsibility_split.md) を参照。

## 現状と課題

以下のファイルが 900 行超となっており、機能追加時に隣接契約の見落としやレビュー負荷の増大を招きやすい。

- `src/components/modal/CardChainFocusModal.tsx`（1,453 行）
- `src/components/layout/TopActionBar.tsx`（1,159 行）
- `src/stores/notesStore.ts`（905 行）

## 対応方針

- すべてのファイルを一括で分割するのではなく、**次にまとまった機能追加・改修が入るバージョンで、変更対象となるファイルのみを機能タスクより前に単独タスクで分割**する。
- 分割後の 1 ファイルあたりの目安は 400〜500 行程度とし、純粋な関数群・サブコンポーネント・状態遷移を責務単位で切り出す。
- 分割タスク内では挙動変更を混ぜず、既存の単体テスト・E2E・`npm run verify` で回帰がないことを確認してから機能タスクへ進む。
