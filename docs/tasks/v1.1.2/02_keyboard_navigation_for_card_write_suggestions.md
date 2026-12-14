# Task 02: Card 作成・編集モーダルのタグ／Chain 候補への方向キー選択対応

## 目的

Card 新規作成・編集モーダル（`CardWriteModal`）内の Tag 追加および Chain（連結先 Card）検索において、入力時に表示される候補ドロップダウンをマウスクリックだけでなく方向キー（`ArrowUp` / `ArrowDown`）＋ `Enter` で選択できるようにし、キーボード操作性を向上させる。

## 要件・仕様

- **Tag 候補の方向キー選択（`src/components/modal/CardTagEditor.tsx`）**
  - `tagSuggestions` 表示中、`ArrowDown` / `ArrowUp` で候補のハイライトインデックスを循環または上下移動できるようにする（初期状態は未選択 `-1` とし、入力文字列そのままの新規 Tag 追加と競合させない）。
  - 候補がハイライトされた状態で `Enter` を押下したときは、ハイライト中の候補 Tag 名を `onAddTag` で追加し、未選択時は従来通り `props.tagInput` を追加する。
  - 候補選択中の `Escape` 押下時はモーダル全体を閉じずに候補ハイライト（または入力補完状態）をクリアする。
  - IME 変換中（`e.isComposing || e.keyCode === 229`）は `ArrowUp` / `ArrowDown` / `Enter` の独自処理を抑止する。
  - ハイライト中の候補が視覚的に判別できるスタイル（`bg-th-accent-soft` 等）および `scrollIntoView` 等によるスクロール追従を実装する。

- **Chain 検索候補の方向キー選択（`src/components/modal/CardLinksSection.tsx`）**
  - `CardTagEditor` と同型の縦型ドロップダウン UI を持つ `Chain` 検索入力（`nextCandidates.slice(0, 8)`）にも、同様に `ArrowUp` / `ArrowDown` / `Enter` / `Escape` による候補選択・確定・IME ガードを実装する。
  - 共通化が有効な場合は、候補インデックス管理ロジックを純粋ヘルパーまたは軽量フックへ切り出す（`src/components/modal/` または `src/hooks/`）。

- **対象外とする箇所**
  - `BulkActionBar.tsx` の `Add tag` ポップオーバーは幅制約のある横並びチップ UI であり、`Tab` キーによる候補巡回が可能なため本タスクの対象外とする。

- **単体テストの追加**
  - 候補インデックス遷移・`Enter` 確定・`Escape` 解除等の純粋ロジックを分離した場合、対応する単体テスト（`*.test.ts`）を追加する。

## 完了条件

- `CardTagEditor` で Tag 入力時に表示された候補を `ArrowUp` / `ArrowDown` で移動し、`Enter` で追加できること（未選択時の新規 Tag 入力 `Enter` も従来通り動作すること）。
- `CardLinksSection` で Chain 検索時に表示された候補を `ArrowUp` / `ArrowDown` で移動し、`Enter` で連結先として追加できること。
- IME 変換中の `ArrowUp` / `ArrowDown` / `Enter` が誤動作しないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
