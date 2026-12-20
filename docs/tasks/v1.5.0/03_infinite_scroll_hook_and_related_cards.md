# Task 03: 無限スクロール共通フック化と Related Cards のメイソンリー化・上限 50 件

## 目的

`MasonryGrid` にある無限スクロール制御を共通フックへ切り出し、フォーカスビュー内の `Related Cards` を 2 列メイソンリーレイアウト・上限 50 件・段階読み込み（無限スクロール）に対応させる。

## 要件・仕様

- **無限スクロール制御の共通フック化**
  - [MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx) に直接実装されている `IntersectionObserver`＋フォールバック制御を共通フック（例: `src/hooks/useInfiniteScroll.ts`）へ切り出す。
  - スクロールコンテナ（`IntersectionObserver` の `root` 要素）を省略可能引数として受け取れるようにし、`onCleanup` で確実に `disconnect()` する。
  - `MasonryGrid` と `CardRelatedSection` の双方から同じフックを利用する。
- **`Related Cards` のメイソンリー化と上限緩和**
  - [CardRelatedSection.tsx](../../../src/components/modal/CardRelatedSection.tsx) を `grid-cols-1 sm:grid-cols-2` から 2 列メイソンリー（狭幅 1 列）へ変更する。既存のカラム配分ロジック（`src/components/masonry/masonryLayout.ts` 等）を再利用する。
  - [CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx) の `findRelatedNotes` 呼び出し上限を `10` から `50` へ引き上げる。
  - 初期表示件数を絞り（例: 10〜16 件程度）、内部スクロール領域（`sm:max-h-[60vh]` の `overflow-y-auto` コンテナ要素）を `root` に指定して追加描画する。`IntersectionObserver` 非対応環境向けの「Show more」フォールバックボタンも備える。
- **実装上の注意点**
  - メイソンリーのカラム配列は再配分のたびに新しい参照になるため、不要な DOM 再生成を防ぐためプリミティブキー（`string` ID）配列で `<For>` を回す。
  - フォーカス対象カードが切り替わった際に、表示件数とスクロール位置を適切に初期化する。
  - 一覧リンクの `Tab` 対象外化（`v1.4.3` の `disableLinkTabFocus` 等）を維持する。
- **テスト**
  - 共通フックの単体テスト（`createRoot` / `dispose`、`root` 指定、`disconnect` 確認）を追加し、`MasonryGrid` の既存無限スクロール挙動が維持されていることを確認する。
  - `Related Cards` で上限 50 件取得および対象カード切替時の表示件数・スクロール位置リセットを確認する。

## 完了条件

- `Related Cards` が 2 列メイソンリー（狭幅 1 列）で描画され、最大 50 件まで段階読み込みで表示できること。
- ドロワー内のカード切り替え時に表示件数とスクロール位置が初期化されること。
- `MasonryGrid` と `CardRelatedSection` が共通の無限スクロールフックを利用していること。
- `npm test` および `npm run build` がパスすること。
