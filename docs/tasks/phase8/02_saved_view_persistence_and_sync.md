# Task 02: Deck 永続化（Local / BYOS）・エクスポート／インポート対応

## 目的

ワークスペース単位で `decks` を永続化・リモート同期できるようにし、JSON / ZIP バックアップや Undo スナップショットでも欠損なく扱えるようにする。

## 要件・仕様

- **`NoteRepository` インターフェース（`src/repositories/noteRepository.ts`）**
  - `getDecks(): Promise<Deck[]>` と `saveDecks(decks: Deck[]): Promise<void>`（または作成・更新・削除メソッド）を追加する。
- **`LocalNoteRepository`（`src/repositories/localNoteRepository.ts`）**
  - ワークスペース別キーで `localStorage` に `decks` を保存・読み出しする。
  - スナップショット取得・復元（削除 Undo 等）時にも `decks` の整合性を保つ。
- **`ByosNoteRepository`（`src/repositories/byosNoteRepository.ts`）**
  - `IndexedDbSnapshotStore` に `decks` を保持し、編集時は `hasPendingChanges = true` として扱う。
  - 手動同期（`pushPendingChanges`）で `data/<id>.json` に `decks` を含めてコミットし、競合解消・変更破棄（`discardPendingChanges`）・リモート取得時にも正しく反映する。
- **エクスポート・インポート（`src/domain/export.ts`, `src/domain/importData.ts`）**
  - ワークスペース JSON エクスポートおよびリポジトリ完全バックアップ ZIP の `data/<id>.json` に `decks` を出力する。
  - インポート時に `decks` を検証・復元し、未記載の旧形式データの場合は空配列としてフォールバックする。

## テスト

- `localNoteRepository.test.ts`: `decks` の保存・取得・ワークスペース分離・スナップショット復元。
- `byosNoteRepository.test.ts`: `decks` のローカル蓄積、`data/<id>.json` への同期出力、変更破棄。
- `export.test.ts` / `importData.test.ts`: `decks` を含む JSON / ZIP の往復（ラウンドトリップ）および旧形式データの互換読み込み。

## 完了条件

- ローカル・外部ストレージ（GitLab / S3 / WebDAV）・エクスポート／インポートの全経路で `decks` が保持され、関連テストがすべてパスすること。
