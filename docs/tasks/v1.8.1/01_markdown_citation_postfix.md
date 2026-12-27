# Task 01: 引用出典記法の後置化と `<q>` URL 形式の整理

## 目的

v1.8.0 で追加した引用構文（`<blockquote>` の出典メタ行・`<q>` の出典 URL）は前置形式のため、[getNoteSummary](../../../src/domain/content.ts) による 1 行目識別（Focus ビューの Prev/Next 等）でカード本文が見えず `[著作名 P.XX]` のみが並ぶ問題がある。生テキストの読み順を画面表示・HTML 構造（本文 → 出典）と一致させるため、両方の出典指定を後置形式へ変更する。

## 要件・仕様

- **`<blockquote>` の出典メタ行を後置化（`[...]` 維持）**
  - [markdown.ts](../../../src/domain/markdown.ts) の `parseMarkdownBlocks` において、`>` 引用ブロックの直後行にある出典メタ行（`[url | 作品名 | 著者名]` 等）を解釈する方式へ変更する（直前行メタデータの解釈は廃止する）。
  - 外枠は `[...]` を維持する（作品名・著者名には `(...)` が多く出現するため、誤爆回避および視覚分離の観点で `[...]` を採用する）。
  - 誤爆ガードとして以下の条件をすべて満たす場合のみ出典メタ行として消費する。
    1. `parseCitationMetaLine` を通過すること（トリム後の先頭が `[`・末尾が `]` であること、空でないこと）。
    2. 次行が存在しない（EOF）または空行（`line.trim() === ''`）であること。
  - 次行に非空行が続く場合や、直前が引用ブロックでない場合は、通常の段落行として扱う。
  - `parseCitationMetaLine` の分割ルール（`split(' | ')`）・`sanitizeCitationUrl` 検証・不正 URL の無害化・`<figure>` / `<figcaption>` 描画・文字数カウント仕様（[content.ts](../../../src/domain/content.ts)）は v1.8.0 のまま維持する（`parseCitationMetaLine` の JSDoc および `parseMarkdownBlocks` / `parseMarkdownInlines` 内のコメントは新記法に合わせて更新する）。

- **`<q>` の出典 URL を後置化・`(...)` 化**
  - [markdown.ts](../../../src/domain/markdown.ts) の `parseMarkdownInlines` において、`[url]""...""` 形式を廃止し、`""引用文""(url)` 形式へ変更する（`[label](url)` と「本体 + `(url)`」の対称性を揃える）。
  - 閉じ括弧の探索は既存の `findClosingLinkParen` を再利用し、URL 内の括弧バランス（Wikipedia 等）を扱う。
  - `""...""` の直後に `(` が続き、対応する `)` までが改行を含まず、かつ中身が `sanitizeCitationUrl`（空白不許可・`new URL()` 検証・`http:` / `https:` 限定）を通過する場合のみ `<q cite="...">` とアイコンリンクを付与する。
  - `(...)` の中身が `http:` / `https:` の有効 URL でない場合（例: `""quoted""(note)` や不正 URL）は、通常の括弧書きとの衝突を避けるため `(...)` を消費せず `<q>` と後続テキストとしてそのまま描画する。
  - 改行をまたぐ `""...""` は引き続き解釈しない。

- **変更・同期対象ファイル**
  - 実装: [markdown.ts](../../../src/domain/markdown.ts)
  - テスト: [markdown.test.ts](../../../src/domain/markdown.test.ts)・[content.test.ts](../../../src/domain/content.test.ts)
  - データ・ドキュメント: [demoData.ts](../../../src/repositories/demoData.ts)（Markdown 記法一覧カードの日英）・`README.adoc`・`README_ja.adoc`・[design_spec.md](../../design_spec.md)

## 完了条件

- `<blockquote>` の後置メタ行（EOF 直前・空行直前、次行非空時の非消費、前置行の非消費）に関する単体テストが [markdown.test.ts](../../../src/domain/markdown.test.ts) に追加・更新されていること。
- `<q>` の `""...""(url)`（有効 URL、括弧入り URL、非 URL の括弧書き非消費、不正スキーム非消費）に関する単体テストが [markdown.test.ts](../../../src/domain/markdown.test.ts) に追加・更新されていること。
- [content.test.ts](../../../src/domain/content.test.ts) の可視文字数カウント検証が新記法に合わせて更新されていること。
- `demoData.ts`（日英）、`README.adoc`、`README_ja.adoc`、`docs/design_spec.md` の記法説明が同期されていること。
- `npm test`、`npm run lint`、`npm run build` がパスすること。
