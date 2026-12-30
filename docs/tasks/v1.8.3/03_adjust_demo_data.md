# Task 03: サンプルデータ（demoData.ts）の調整（Markdown 記法カードの修正・分割と UI 表現の追従）

## 目的

サンプルデータ（[src/repositories/demoData.ts](../../../src/repositories/demoData.ts)）の日英双方の「Markdown 記法一覧（`guide-markdown`）」カードでインラインコードが崩れる問題と、フェンスコードブロック記法がサンプルに現れない状態を解消する。あわせて `guide-related` の旧 UI 表現および日本語版 `guide-start-workspace` の見出し表現を整理する。

## 要件・仕様

- **フェンスコードブロックでの記述**
  - [src/repositories/demoData.ts](../../../src/repositories/demoData.ts) の日英双方の Markdown 記法カード本文を 4 文字以上のフェンス（`~~~~` または ````` ```` `````）で囲み、各記法例を等幅テキストとしてそのまま表示する。
  - [src/domain/markdown.ts](../../../src/domain/markdown.ts) の `FENCE_RE` 判定は CommonMark 準拠（同一文字種・開始フェンス長以上・行頭のみ）のため、内側で ```` ``` ```` や `~~~` を記述してもコードブロックが途中で切れず、バックスラッシュエスケープも解釈されない。
- **複数枚への分割と日英の粒度・メタデータ統一**
  - 1 枚で全記法を書き切る必要はなく、256 文字制限と可読性に合わせてテーマごとの 5 枚構成（`guide-markdown`（装飾）→ `guide-markdown-links`（リンク）→ `guide-markdown-lists`（リスト）→ `guide-markdown-quotes`（引用）→ `guide-markdown-code`（コードブロック））へ分割する。
  - 各記法は個別のコードブロックで囲み、バックスラッシュエスケープ・リストが 1 段のみであること・非対応事項はコードブロック外の本文で説明する。
  - 引用は出典行なし／ありでコードブロックを分け、出典行 `[url | 作品 | 著者]` の各項目が個別に省略可能である旨を本文で説明する。
  - 日英でカードの区切り方・粒度・メタデータ（ID・`tags`・`color`・`created_at` の並び順）を揃える。
  - 現行カードに含まれる全記法（強強調・強調・打消・インラインコード・インライン引用／URL 付き引用・リンク・自動 URL・ブロック引用＋出典行・1 段リスト・コードブロック・バックスラッシュエスケープ）と非対応事項（見出し・表・生 HTML）を、分割後も取りこぼさず維持する。
- **連結（Chain）の整理**
  - 既存の `guide-markdown` → `guide-image` の連結は切り離して `guide-image` を独立させる（`guide-image` は他カードからの参照がなく、話題としても独立しているため）。
  - 分割した Markdown 記法カード同士だけで Chain（`next_note_ids`）を構成する。
- **旧 UI 表現・見出し表現の整理**
  - 日英双方の `guide-related` に残っている「Focus モーダル下部の Related バー / Related bar at the bottom of Focus view」という旧表現を、Task 02 反映後の現行 UI（カード直下の `Related` ボタン）に合わせる。
  - 日本語版 `guide-start-workspace` の見出し「使い始め方」を英語版に合わせて `Getting Started` へ統一する。

## 完了条件

- 日英双方の Markdown 記法カードで記法例のレンダリング崩れがなく、フェンスコードブロック記法がサンプルに含まれ、現行の記法・非対応事項がすべて維持されていること。
- 日英で分割カードの区切り・粒度・メタデータ（ID・タグ・色・日時の並び）が揃っており、`guide-image` が独立して Markdown 記法カード同士のみの Chain になっていること。
- 日英双方の `guide-related` の表現が現行 UI（カード直下の `Related` ボタン）に整合しており、日本語版 `guide-start-workspace` の見出しが `Getting Started` に統一されていること。
- 一覧・フォーカスビューで表示崩れがないこと。
- `src/repositories/localNoteRepository.test.ts` の 256 文字制限・参照整合性テストを含む `npm test` および `npm run build` がパスすること。
- E2E テストを追加・変更した場合、またはストア層・リポジトリ層等の結合面を変更した場合は、対象範囲の `--project=blink` E2E がパスすること。
