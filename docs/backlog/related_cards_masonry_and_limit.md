# Related Cards のメイソンリー化・上限 50 件・無限スクロール対応

- **想定区分（目安）**: MINOR

> [!NOTE]
> `Related Cards` 内のカーソル移動は [keyboard_shortcuts_and_focus_navigation.md](./keyboard_shortcuts_and_focus_navigation.md) のスコープで扱う。本項目のメイソンリー化（2 列構造確定）を先に実施すると、カーソル移動実装時の手戻りを防げる。

## 概要

フォーカスビュー内の `Related Cards`（2 ホップ関連カード一覧）を 2 列 CSS Grid からメイソンリーレイアウトへ変更し、表示上限を 10 件から 50 件へ緩和する。あわせて、ドロワー開口時の描画負荷を抑えるため、`MasonryGrid` と共通化した無限スクロール（段階読み込み）を導入する。

## 現状と課題

- [CardRelatedSection.tsx](../../src/components/modal/CardRelatedSection.tsx) は `grid-cols-1 sm:grid-cols-2` のため、高さの異なるカードが並ぶと行高が最大カードに引きずられて縦の余白が空く。
- [CardChainFocusModal.tsx](../../src/components/modal/CardChainFocusModal.tsx) で `findRelatedNotes(props.note, props.allNotes, 10)` と上限が 10 件にハードコードされている。
- 上限を 50 件へ緩和したまま全件を初回描画すると、Markdown レンダリング負荷が高くなる。
- 無限スクロールの `IntersectionObserver` 制御が [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) に直接書かれており、他のスクロール領域から再利用できない。

## 対応方針

- **メイソンリー化**:
  - [CardRelatedSection.tsx](../../src/components/modal/CardRelatedSection.tsx) を 2 列メイソンリーレイアウト（狭い画面では 1 列）へ変更する。既存のカラム配分ロジック（`src/components/masonry/masonryLayout.ts` 等）の流用可否を確認して再利用する。
- **上限件数の緩和**:
  - [CardChainFocusModal.tsx](../../src/components/modal/CardChainFocusModal.tsx) の `findRelatedNotes` 呼び出し上限を `10` から `50` へ引き上げる。
- **無限スクロールの共通モジュール化と適用**:
  - [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) の `IntersectionObserver`＋フォールバック制御を共通フック（例: `src/hooks/useInfiniteScroll.ts`）へ切り出し、`MasonryGrid` と `CardRelatedSection` の双方から呼び出す。
  - `CardRelatedSection` では初期表示件数を絞って（例: 10〜16 件程度）スクロール末尾で追加描画し、`IntersectionObserver` 非対応環境向けの「Show more」フォールバックボタンも備える。

## 実装時の注意点

- **`IntersectionObserver` の `root` 指定**: [CardRelatedSection.tsx](../../src/components/modal/CardRelatedSection.tsx) は `overflow-y-auto` を持つ内部スクロール領域（`sm:max-h-[60vh]`）で描画されるため、共通フックは `root` 要素を省略可能引数として受け取れるようにし、`CardRelatedSection` ではそのスクロールコンテナ要素を明示的に渡すこと（デフォルトの viewport のままだと発火タイミングがズレる）。
- **リソース解放**: `IntersectionObserver` は必ず `onCleanup` で `disconnect()` する。
- **細粒度更新**: メイソンリーのカラム配列は再配分のたびに新しい参照になるため、不要な DOM 再生成を防ぐためプリミティブなキー（`string` ID）配列で `<For>` を回す。
- **リセット制御**: 対象カードが切り替わった際（ドロワーで別カードへ遷移した際）に、表示件数とスクロール位置を適切に初期化する。
- **テスト**: 共通フック・`CardRelatedSection`・`MasonryGrid` の既存動作が壊れていないことを単体テスト／E2E で確認する。
