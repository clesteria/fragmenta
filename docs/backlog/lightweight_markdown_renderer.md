# Markdown 描画のライト実装化（vendor-markdown 削減）

## 概要

[MarkdownRenderer.tsx](../../src/components/MarkdownRenderer.tsx) で使用している `react-markdown` + `remark-gfm` を、利用書式を絞った自前の軽量パーサ＋JSX レンダラへ置き換え、`vendor-markdown` バンドルを大幅に削減する。

> [!NOTE]
> 初期バンドルサイズ削減の関連項目として [initial_bundle_lazy_loading.md](./pending/initial_bundle_lazy_loading.md) も参照。

## 現状と課題

- 現状の `vendor-markdown` チャンク（`react-markdown` / `remark-gfm` / `unified` / `micromark` 等）は **約 163.7 KiB raw / 49.4 KiB gzip** を占めている。
- 一方、ノート本文 200 文字上限という前提や、[index.css](../../src/index.css)（`.markdown-body`）・[sampleData.ts](../../src/repositories/sampleData.ts) で実際に使われている書式に対して、CommonMark / GFM フル仕様のパーサは過剰。

## 対応方針

- **対応書式の線引き（仮案・着手時に詳細確定）**:
  - **ブロック要素**: 段落（`p`）、コードブロック（`pre` / `code`）、引用（`blockquote`）、1 段のみの箇条書き（`ul` / `ol`、ネストなし）。
  - **インライン要素**: 太字（`strong`）、斜体（`em`）、取り消し線（`del`）、インラインコード（`code`）、リンク（`a`）および裸 URL の自動リンク。
  - **非対応とする書式**: テーブル、タスクリスト、リストのネスト、見出し（`#` 等。必要性は着手時に再確認）、生 HTML、参照リンク。
- **安全な実装構成**:
  - Markdown 文字列を軽量ノード配列へ変換する純粋 TypeScript パーサを作成し、`node` 環境の Vitest で単体テストを網羅する。
  - React 側はノード配列を JSX 要素へ描画するのみとし、`dangerouslySetInnerHTML` 不使用・生 HTML 無効化・[sanitizeMarkdownUrl](../../src/domain/markdown.ts) による URL スキーム検証および外部リンク属性付与を維持する。
- **ドキュメント更新**: 置換後はドキュメント上の表記を「Markdown 的書式を流用できるライト実装」へ合わせる。
