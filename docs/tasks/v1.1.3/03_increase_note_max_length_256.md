# Task 03: 付箋本文の文字数上限を 256 文字へ引き上げ

- **区分**: PATCH

## 目的

付箋本文の最大文字数（`MAX_NOTE_CONTENT_LENGTH`）を 200 文字から 256 文字へ引き上げる。

## 要件・仕様

- **文字数定数の変更**
  - `src/types/note.ts` の `MAX_NOTE_CONTENT_LENGTH` を `200` から `256` へ変更する。
- **テスト・ドキュメント同期**
  - `src/domain/content.test.ts` や `src/domain/importData.test.ts` など、200 文字を前提としている境界値テスト・エラーメッセージ検証を更新する。
  - `docs/design_spec.md` 等に文字数上限の記載がある場合は 256 文字へ同期する。

## 完了条件

- 付箋の作成・編集・インポート検証において 256 文字まで許容され、257 文字以上でエラーとなること。
- `npm test` および `npm run build` がパスすること。
