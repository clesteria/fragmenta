# Task 02: 独自 Markdown 実装の構文・スタイル改定

## 目的

カード本文の独自軽量 Markdown 実装（[markdown.ts](../../../src/domain/markdown.ts)・[content.ts](../../../src/domain/content.ts)・[MarkdownRenderer.tsx](../../../src/components/MarkdownRenderer.tsx)・[index.css](../../../src/index.css)）について、インライン引用・引用元の構造化表現の追加、`<em>` / `<strong>` の記法・視覚表現の整理、`<blockquote>` の斜体廃止を行う。

## 要件・仕様

- **インライン引用（`<q>`）の追加**
  - デリミタはダブルクォート 2 つ（`""...""`）を採用し、`findClosingDelimiter` による既存 2 文字デリミタ走査（`**` / `~~` と同様）で実装する。
  - 空の `""` はテキストとして残し（`end > i + 2`）、改行をまたぐ `""...""` は解釈しない（複数行の引用は `<blockquote>` の責務とする）。
  - `ESCAPABLE_CHARS` への `"` 追加、[content.ts](../../../src/domain/content.ts) の `extractInlineText` への `case 'q'` 追加を行う。
  - `cite` 属性として `[url]""...""` 形式（`[...]` の直後に空白なしで `""...""` が続く場合）に対応する。`parseMarkdownInlines` での `[` 分岐は、出現頻度が高く閉じ `]` 直後が `(` と `""` で排他的なため、既存の `[label](url)` を先に判定し、その後に `[url]""...""` を判定する。
  - `http://` / `https://` で始まる URL 形式かつ `sanitizeCitationUrl`（空白不許可・`new URL()` 検証・`http:`/`https:` 限定）を通過した場合のみ `<q cite="...">` とアイコンリンクを付与する。不正 URL（空白・`|` を含む場合や `sanitizeCitationUrl` 失敗）時は `<a>` と同じ無害化方針で `cite` 属性・アイコンリンクを付けず、引用部分のみ `<q>` として描画する。
  - 自動引用符は言語に依存させず CSS で `quotes: '“' '”';` を明示指定する。CSS の `::before` / `::after` による引用符は [content.ts](../../../src/domain/content.ts) の文字数カウント対象に含めない（AST 内のテキストのみカウントする）。

- **`<em>` / `<strong>` のスタイル変更**
  - 両方とも `font-style: normal; font-weight: normal; color: inherit;` としてブラウザ標準の斜体・太字・文字色を解除する。
  - 薄い背景マーカー（文字下部の背景下線）で表現し、リンク（`<a>` の実線下線）との誤認を防ぐ。
  - 専用トークン `--th-markdown-em-marker`（黄系）・`--th-markdown-strong-marker`（赤系）をライト（`:root`）・ダーク（`[data-theme='dark']`）へ定義する。透明度は初期値としてライト 30% / ダーク 35〜40% 程度を仮置きし、全カード背景色でのレンダリング結果を見て最終調整する。
  - 色覚多様性への配慮として、`<em>` 側のマーカー高さを `<strong>` より低くして形状でも区別する（白黒印刷は想定外とする）。

- **`<em>` / `<strong>` のデリミタ整理（破壊的変更）**
  - 生テキスト時の可読性を優先し、`<em>` は `_`（1 つ）のみ、`<strong>` は `**`（2 つ）のみに限定する（`*` 1 つ・`__` 2 つは解釈しない）。

- **`<blockquote>` の斜体廃止と出典構文（`cite` / `<figcaption>`）の追加**
  - `.markdown-body blockquote` から `font-style: italic;` を削除する。
  - AsciiDoc 風の直前行メタデータ（内部デリミタは前後半角スペース 1 つ付きのパイプ、`split(' | ')` 相当）を採用し、直後が `>` の引用ブロックであるときだけ解釈する。
  - 先頭が `http://` / `https://` で始まる場合（かつ `sanitizeMarkdownUrl` を通過した場合）は `cite` 属性用の URL とし、残りを `<figcaption>` のテキストとして扱う（`[url | 作品名 or 著者名 | 著者名]`）。
  - 先頭が `http://` / `https://` で始まらない場合は、`cite` 属性を付けず著者名・作品名のみの `<figcaption>` として扱う（`[著者名]`、`[作品名 | 著者名]` 等）。
  - URL が `sanitizeMarkdownUrl` を通らなかった場合は `<a>` と同じ無害化方針とし、`cite` 属性・アイコンリンクを付けず、残りの出典テキストのみ `<figcaption>` に出す（テキストもない不正 `[url]` 単体の場合は出典なしとして `<blockquote>` 単体で描画する）。
  - 出典メタ行（有効なテキストまたは有効な URL）があるときのみ `<figure>` でラップし、`<blockquote>` と `<figcaption>` を出力する。単なる `> ` のみの場合は `<figure>` を出さず `<blockquote>` 単体とする。
  - `<figcaption>` の表示ルール:
    - 複数項目（`split(' | ')` 区切り）は各要素をトリムした上で画面上では `, ` で結合し、行頭に `— `（U+2014 em dash）を付ける。
    - `[url]` 単体時は動的タイトル取得を行わず、アイコンリンクのみ表示する。
    - `<figcaption>` 内のインライン記法は解釈せずプレーンテキストとして扱う。
    - `<figcaption>` 自体のスタイルは斜体（`font-style: italic;`）とし、本文との間隔は `.markdown-body` の 1 行分（`margin-top: calc(0.9rem * 1.6)`）とする。
  - `<cite>` は導入せず、著者名・作品名のいずれも `<figcaption>` のみで統一する。
  - スタイル配置: `.markdown-body figure` は `all: unset; display: block;` で UA スタイルを除去した上で、従来の引用枠スタイル（`margin: 0.5rem 0; padding-left: 0.75rem; border-left: 3px solid var(--th-border-strong); color: var(--th-text-muted);`）を `<figure>` 側へ適用し、`<figure>` 内の `<blockquote>` は枠・余白をリセットして `<figcaption>` を同じ引用枠内に収める。出典なしの単独 `<blockquote>` には同じ引用枠スタイルを適用する。
  - 文字数カウント（[content.ts](../../../src/domain/content.ts) の `extractBlockText`）は、`cite` 属性の URL 部分は除外し、画面に表示される `<figcaption>` の可視テキスト（および `<q>` 本文）のみを対象とする。`getNoteSummary` は既存の `<a>` と同様に生テキスト 1 行目ベースのまま変更しない。

- **`cite` 属性の画面表示**
  - `<blockquote>`（`<figcaption>` の末尾、出典テキストがない `[url]` のみの場合も含む）・`<q>`（`quotes` の内側・本文末尾）の両方で、`@lucide/solid` の `MessageSquareQuote`（`message-square-quote`）を用いた小さなアイコンリンク（`<a>`）を添えて表現を統一する。
  - 通常の `<a>` と同様に `sanitizeMarkdownUrl` 検証、クリック時の `e.stopPropagation()`、外部リンク属性（`target="_blank" rel="noopener noreferrer"`）、`disableLinkTabFocus` 対応、および `aria-label`（例: `Open citation source`）を付与する。
  - スタイルは専用クラス（例: `.markdown-cite-link`）で通常リンク `.markdown-body a` の下線・`:visited` 色から分離し、平時は通常色（`color: inherit`）かつ下線なし、ホバー・フォーカス時のみリンク色へ切り替える。本文との間には左余白（`<q>` は `margin-left: 0.35em`、斜体の `<figcaption>` は `margin-left: 0.5em`、`[url]` 単体の `<figcaption>` は `0`）を付ける。
  - `<q>` 内でも引用本文内の既存 `<a>` とは兄弟要素として並べるため `<a>` の入れ子は発生せず、アイコンリンク側もテキストを持たない SVG のみで平時は通常色・下線なしのため本文との混同は起きない。

- **変更・同期対象ファイル**
  - 実装: [markdown.ts](../../../src/domain/markdown.ts)・[content.ts](../../../src/domain/content.ts)・[MarkdownRenderer.tsx](../../../src/components/MarkdownRenderer.tsx)・[index.css](../../../src/index.css)
  - テスト: [markdown.test.ts](../../../src/domain/markdown.test.ts)・[content.test.ts](../../../src/domain/content.test.ts)
  - データ・ドキュメント: [demoData.ts](../../../src/repositories/demoData.ts)（L241・L559 の Markdown 記法一覧カード）・`README.adoc`・`README_ja.adoc`・[design_spec.md](../../design_spec.md)

## 完了条件

- `parseMarkdownInlines` / `parseMarkdownBlocks` / `extractRenderedNoteText` / `countRenderedNoteChars` の単体テスト（`<q>`, `[url]""...""`, 出典付き `<blockquote>`, 不正 URL 無害化, `_` / `**` 限定, 改行不許可）が追加・更新されていること。
- `demoData.ts`（日英）、`README.adoc`、`README_ja.adoc`、`docs/design_spec.md` の Markdown 記法説明が同期されていること。
- `--th-markdown-em-marker` / `--th-markdown-strong-marker` の透明度がライト／ダーク／各カード背景色の描画確認で問題ないこと。
- `npm test`、`npm run lint`、`npm run build` がパスすること。
- 関連する `--project=blink` E2E テスト（またはレンダリング確認）がパスすること。
