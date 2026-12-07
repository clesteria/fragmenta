# Task 04: Markdown 描画のライト実装化（vendor-markdown 削減）

## 目的

[MarkdownRenderer.tsx](../../../../src/components/MarkdownRenderer.tsx) で使用している `react-markdown` + `remark-gfm` を、利用書式を絞った自前の軽量パーサ＋JSX レンダラへ置き換え、`vendor-markdown` バンドル（約 163.7 KiB raw / 約 49.4 KiB gzip）を大幅に削減する。

> [!NOTE]
> 初期バンドルサイズ削減の関連項目として [04_initial_bundle_lazy_loading.md](../phase31/04_initial_bundle_lazy_loading.md) も参照。

## 要件・仕様

- **対応書式の線引き**
  - **ブロック要素**: 段落（`p`）、コードブロック（`pre` / `code`）、引用（`blockquote`）、1 段のみの箇条書き（`ul` / `ol`、ネストなし）。
  - **インライン要素**: 太字（`strong`）、斜体（`em`）、取り消し線（`del`）、インラインコード（`code`）、リンク（`a`）および裸 URL の自動リンク。
  - **非対応とする書式**: テーブル、タスクリスト、リストのネスト、見出し（`#` 等。必要性は実装着手時に最終確認）、生 HTML、参照リンク。
- **安全な実装構成**
  - Markdown 文字列を軽量ノード配列へ変換する純粋 TypeScript パーサを作成し、`node` 環境の Vitest で単体テストを網羅する。
  - React 側はノード配列を JSX 要素へ描画するのみとし、`dangerouslySetInnerHTML` 不使用・生 HTML 無効化・[sanitizeMarkdownUrl](../../../../src/domain/markdown.ts) による URL スキーム検証および外部リンク属性付与を維持する。
- **依存整理・ドキュメント更新**
  - 不要になった `react-markdown` / `remark-gfm` 依存および [vite.config.ts](../../../../vite.config.ts) の `vendor-markdown` チャンク設定を整理する。
  - 置換に合わせて `README.adoc` や [design_spec.md](../../../design_spec.md) 等の表記を「Markdown 的書式を流用できるライト実装」へ更新する。

## 完了条件

- 自前ライトパーサの単体テストおよび Task 01〜02 の E2E テストがパスし、`vendor-markdown` 分のバンドルサイズが削減されていること。
- XSS 対策（生 HTML 無効化・URL スキーム検証）が維持されていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
