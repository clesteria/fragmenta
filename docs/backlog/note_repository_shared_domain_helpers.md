# Local / BYOS リポジトリ共通ドメイン適用ロジックの関数合成への抽出

- **想定区分（目安）**: MINOR

## 概要

`src/repositories/localNoteRepository.ts` と `src/repositories/byosNoteRepository.ts` で重複しているドメイン変換・検証・修復手順を純粋関数ヘルパーとして抽出し、関数合成（Composition）で共用する。

> [!NOTE]
> ローカルデータの保存基盤を `IndexedDbSnapshotStore` へ統合する検討は [local_notes_indexeddb_snapshot_unification.md](./local_notes_indexeddb_snapshot_unification.md) に切り出している。本項目は同タスクと合わせて着手するのが効率的。

## 現状と課題

- `byosNoteRepository.ts`（約 1200 行）と `localNoteRepository.ts`（約 710 行）の双方に、「データ読込 → `src/domain/` の純粋関数適用（タグ名変更・削除、リンク整合、並び順更新、自動修復警告の保持等）→ 永続化」の骨格が重複している。
- 仕様変更時に片方のリポジトリだけ修正が漏れるリスクがある。

## 対応方針

- 継承ベース（`abstract class`）の Template Method は将来のストレージ構造変更で結合が足かせになりやすいため採用しない。
- 代わりに、両リポジトリで共通のドメイン変換・検証・整合処理手順を純粋関数ヘルパーとして抽出し、`LocalNoteRepository` / `ByosNoteRepository` は永続化先差分（ローカル保存 vs IndexedDB + リモート差分同期・競合検知）だけに集中させる。
- 抽出時は既存の `localNoteRepository.test.ts` / `byosNoteRepository.test.ts` で回帰を確認し、必要なら抽出したヘルパーの単体テストを追加する。
