# NoteRepository の能力別インターフェース分離と instanceof 分岐の解消

- **想定区分（目安）**: PATCH

## 概要

`src/stores/notesStore.ts` 内に散在する `instanceof ByosNoteRepository` / `instanceof LocalNoteRepository` 分岐を、同期・リビジョン管理などの能力を表すインターフェース（Interface Segregation）と型ガード関数へ置き換える。

## 現状と課題

- `src/repositories/noteRepository.ts` で `NoteRepository` インターフェースを定義しているにもかかわらず、`src/stores/notesStore.ts` 内に `instanceof ByosNoteRepository`（17 箇所）と `instanceof LocalNoteRepository`（1 箇所）の計 18 箇所の具象クラス分岐が存在する。
- ストア層が具象実装クラスへ直接依存しているため、同期機能を持つ別実装やテスト用モックを差し替える際に分岐漏れが起きやすい。

## 対応方針

- 同期・リビジョン・未同期フラグ・破棄・リモート確認などの契約を切り出した能力別インターフェース（例: `SyncableNoteRepository`）と型ガード関数（例: `isSyncableNoteRepository`）を `src/repositories/` に定義する。
- `src/stores/notesStore.ts` 内の `instanceof` 分岐を型ガード・契約ベースへ置き換え、具象クラスへの依存を除去する。
- `src/stores/notesStore.test.ts` および関連リポジトリテストで、同期対応／非対応の契約境界が保たれることを確認する。
