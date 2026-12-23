# Task 07: リロード直後の Deck 選択時にメイソンリーの一部カードが透明化・非表示になる不具合の調査・修正

## 目的

リロード後に `Deck` を選択した際、一部カードが DOM 上に存在しホバー・クリック・カーソル操作が機能するにもかかわらず、一覧上で見えなくなる不具合を再現・原因特定し、修正する。

## 現象・確認済みの条件

- メイソンリー表示で、一部の列だけ不自然にカードが抜けたように見える（隣の列は表示されているのに、ある列だけ 1 枚目しか表示されない等）。
- ホバー・クリック・タグクリックによる絞り込み・カードフォーカスはすべて動作する。
- カード選択カーソルでも対象カードを選択でき、Enter によるフォーカス・FAB・ショートカットも機能する（ただしカーソル枠も表示されない）。
- 同じ条件のタグを順番に選んで絞り込んだ場合は発生しない。
- 別条件（タグ等）を選んで一度解除してから同じ `Deck` を選ぶと発生せず、並び順も同一である。

## 調査結果（確定事項 / FIX）

- **対象要素の絞り込み**
  - カード要素に `opacity` / `transition-opacity` / Web Animations API（`el.animate`）を持つ箇所は [MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx) のみに限定されている（`CardChainUnit.tsx`・`CardItem.tsx` にルート要素の透明化はない）。
  - 「ホバー・クリック・カーソル操作が動作し、カードもカーソル枠も見えない」症状は、遮蔽・`display: none`・`visibility: hidden` では成立しないため、カードラッパー `<div>` の `opacity` 欠落または同一要素上での `opacity` アニメーション／合成レイヤの干渉が原因領域である。
- **コード上の競合要因**
  - [MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx) のカードラッパー `<div>` に、以下 2 つが **非ドラッグ時も含め常時同居** している。
    - 新規出現アニメーション（478-490 行）: `prevRects` 未登録カードに対する `el.animate([{ opacity: 0, transform: 'translateY(6px) scale(0.985)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 200, easing: 'ease-out' })`
    - ドラッグ中周囲減光用の CSS トランジション（626-628 行）: `transition-opacity duration-150`（Task 03 / `0accc83` で追加、非ドラッグ時も常時付与）
- **3 ブラウザ再現検証結果（Blink / WebKit / Gecko）**
  - 初期表示件数（24 件）外を含むカード群（`late` 12 件 + `filler` 24 件、幅 1440 / 1280 / 1000px）でリロード直後に `Deck` を選択する合成ケースを検証した。
  - 選択直後 20ms 時点では `prevRects` 未登録カードに `opacity: 0.13〜0.23`（`running` な WAAPI `Animation`）と `transition-property: opacity` の共存を確認した。
  - 一方、**600ms 経過時点では Blink / WebKit / Gecko のいずれでも全カードが `opacity: 1` / `anims: []` / `visibility: visible` に復帰**し、恒久的に透明化したまま残る現象はヘッドレス E2E 環境では未再現。

- **案 A（`transition-opacity` のドラッグ中限定化）の結果**
  - 非表示カードと表示カードの HTML は同一（`class="relative"`、余計なクラス差・`style` 属性なし）で、案 A 適用下でも事象は解消しなかったため、案 A の変更は取り下げ済み。
- **事象発生時の DevTools 実測結果**
  - 非表示カード（`<article>` 選択時）の `computedStyle`・`getAnimations()` は `opacity: "1"` / `transform: "none"` / `visibility: "visible"` / `animations: []` / `colOpacity: "1"` / `colTransform: "none"` / `colOverflow: "visible"` で正常だった。
  - スニペット実行直後（`getComputedStyle` / `getBoundingClientRect` による強制再計算）およびリサイズによる配置変更タイミングで表示された。タブ切替・スクロールでは復帰しなかった。
  - これにより、WAAPI の `playState: "running"` 残留ではなく、**新規出現時の `opacity: 0 -> 1` + `transform` アニメーション等を契機に、ブラウザの合成レイヤ（コンポジタ）側で未描画のまま取り残される現象**と特定した。

## 調査観点・要件・仕様

- **比較・検証した案と最終決定**
  - **案 A（取り下げ）**: `transition-opacity duration-150` をドラッグ中のみ付与 → 実環境で事象が解消せず、HTML にも差がないため取り下げ。
  - **案 2（不採用）**: 新規出現カード（`prevRects` 未登録）の `el.animate` を削除し、既存カードの移動 FLIP（`translate` のみ）を維持 → 欠落は解消したが、ごく一部のみ FLIP する見え方になった。
  - **条件切替時の FLIP 抑止（不採用）**: `listResetKey` 変化時（および直後の高さ確定リフロー）に FLIP を抑止 → 欠落は解消したが、動きが少なくなりすぎて物足りない体感になった。
  - **案 1（採用 / FIX）**: 条件切替時の FLIP を維持しつつ、[MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx) の新規出現カード（`prevRects` 未登録）の `el.animate` から `opacity: 0 -> 1` を除去し、`transform`（`translateY(6px) scale(0.985)` → `translateY(0) scale(1)`）のみ残す。
    - 理由: 実環境で元の透明化・欠落問題が解消し、かつ試した案の中で最も元の動きに近く自然なアニメーション感を維持できたため。
- **追加検証・回帰防止**
  - `npm test` / `npm run build` / `npm run lint` および関連 E2E テスト（`e2e/filters-and-decks.spec.ts`）で回帰がないことを確認する。

## 完了条件

- [x] 不具合の原因が特定され、実環境で解消が確認できること。
- [x] リロード直後に `Deck` を選択した際、メイソンリー上で全対象カードが欠落なく描画されること。
- [x] `npm test` および `npm run build` がパスすること。
- [x] E2E テストを追加・変更した場合は、対象 spec がパスすること（既存 `e2e/filters-and-decks.spec.ts` で回帰確認）。
