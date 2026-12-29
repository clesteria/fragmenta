# Task 03: サンプルデータ（demoData.ts）の調整（Markdown 記法カードの修正・分割と UI 表現の追従）

## 目的

サンプルデータ（[src/repositories/demoData.ts](../../../src/repositories/demoData.ts)）の日英双方の「Markdown 記法一覧（`guide-markdown`）」カードでインラインコードが崩れる問題と、フェンスコードブロック記法がサンプルに現れない状態を解消する。あわせて `guide-related` に残っている旧 UI 表現を現行 UI（Task 02 反映後）へ合わせる。

## 要件・仕様

- **フェンスコードブロックでの記述**
  - [src/repositories/demoData.ts](../../../src/repositories/demoData.ts) の日英双方の Markdown 記法カード本文を 4 文字以上のフェンス（`~~~~` または ````` ```` `````）で囲み、各記法例を等幅テキストとしてそのまま表示する。
  - [src/domain/markdown.ts](../../../src/domain/markdown.ts) の `FENCE_RE` 判定は CommonMark 準拠（同一文字種・開始フェンス長以上・行頭のみ）のため、内側で ```` ``` ```` や `~~~` を記述してもコードブロックが途中で切れず、バックスラッシュエスケープも解釈されない。
- **複数枚への分割と日英の粒度・メタデータ統一**
  - 1 枚で全記法を書き切る必要はなく、256 文字制限と可読性に合わせて複数枚へ分割する。
  - 具体的な分割構成は実装時に調整するが、日英でカードの区切り方・粒度・メタデータ（ID・`tags`・`color`・`created_at` の並び順）を揃える。
  - 現行カードに含まれる全記法（強強調・強調・打消・インラインコード・インライン引用／URL 付き引用・リンク・自動 URL・ブロック引用＋出典行・1 段リスト・コードブロック・バックスラッシュエスケープ）と非対応事項（見出し・表・生 HTML）を、分割後も取りこぼさず維持する。
- **連結（Chain）の整理**
  - 既存の `guide-markdown` → `guide-image` の連結は切り離して `guide-image` を独立させる（`guide-image` は他カードからの参照がなく、話題としても独立しているため）。
  - 分割した Markdown 記法カード同士だけで Chain（`next_note_ids`）を構成する。
- **旧 UI 表現の修正（`guide-related`）**
  - 日英双方の `guide-related` に残っている「Focus モーダル下部の Related バー / Related bar at the bottom of Focus view」という旧表現を、Task 02 反映後の現行 UI（カード直下の `Related` ボタン）に合わせる。

## 完了条件

- 日英双方の Markdown 記法カードで記法例のレンダリング崩れがなく、フェンスコードブロック記法がサンプルに含まれ、現行の記法・非対応事項がすべて維持されていること。
- 日英で分割カードの区切り・粒度・メタデータ（ID・タグ・色・日時の並び）が揃っており、`guide-image` が独立して Markdown 記法カード同士のみの Chain になっていること。
- 日英双方の `guide-related` の表現が現行 UI（カード直下の `Related` ボタン）に整合していること。
- 一覧・フォーカスビューで表示崩れがないこと。
- `src/repositories/localNoteRepository.test.ts` の 256 文字制限・参照整合性テストを含む `npm test` および `npm run build` がパスすること。
- E2E テストを追加・変更した場合、またはストア層・リポジトリ層等の結合面を変更した場合は、対象範囲の `--project=blink` E2E がパスすること。
