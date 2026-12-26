# Task 02: フォーカスビュー中央 Card のテキスト選択復帰とモーダル誤閉鎖防止

## 目的

フォーカスビュー（[CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx)）の中央 Card 本文でドラッグによるテキスト選択・部分コピーを再び可能にし、タグチップ・日付の誤選択防止およびカード外ドラッグ終了時のモーダル誤閉鎖防止と合わせて仕様・実装・ドキュメントを揃える。

## 要件・仕様

- **テキスト選択可否の切り替え（[CardItem.tsx](../../../src/components/masonry/CardItem.tsx) / [CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx)）**
  - `CardItem` に `allowTextSelection?: boolean` 相当の prop を追加する。
  - `<article>` の `select-none touch-callout-none` は維持し、タグチップ（クリックによる条件追加動作は維持）と日付表示（`<time>`）は選択不可のままとする。
  - `allowTextSelection` が有効な場合のみ、本文コンテナ（`.markdown-body`）に `select-text` を付与し、`onContextMenu` では本文内（および既存の `a` 要素内）で `e.preventDefault()` をスキップしてブラウザ標準メニュー（コピー等）を出せるようにする。また、WebKit 系（iOS Safari 等）では親の `-webkit-touch-callout: none` が子孫へ継承されるため、本文コンテナ側で `-webkit-touch-callout: default` により打ち消す（または付与対象を非本文側へ分ける）。
  - [CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx) の中央 Card のみ同 prop を有効化する。一覧（[CardChainUnit.tsx](../../../src/components/masonry/CardChainUnit.tsx)）では未指定のまま選択抑止を維持する。
- **カード外へのドラッグ選択終了時のモーダル誤閉鎖防止（[ModalOverlay.tsx](../../../src/components/ui/ModalOverlay.tsx) / [CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx)）**
  - カード内で `pointerdown` を開始してカード外（背景）でボタンを離した場合に共通祖先の `ModalOverlay` で `click` が発火して閉じるのを防ぐ。
  - なお [CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx) では `ModalOverlay` 直下に全画面ラッパー `div` があるため、単純な `e.target === e.currentTarget` 判定では背景余白クリックでも閉じなくなる。背景クリック閉鎖を維持できるよう、既存の `stopPropagation()` 境界（[DialogShell.tsx](../../../src/components/ui/DialogShell.tsx) や `renderCenterCard` 等）と揃え、コンテンツ側で `pointerdown` 伝播を止めた上で `ModalOverlay` に `pointerdown` が到達した場合のみ `props.onClose()` を許可する等のガードを実装する。
- **ドキュメント・テストの更新**
  - [design_spec.md](../../../docs/design_spec.md#L359) の一覧 Card・フォーカスビュー中央 Card のテキスト選択仕様を現行仕様へ合わせて更新する。
  - フォーカスビュー中央 Card 本文の選択可、一覧 Card の選択不可、タグ・日付の選択不可、およびカード外ドラッグ終了時にフォーカスビューが閉じないことを検証するテストを追加・更新する。

## 完了条件

- フォーカスビュー中央 Card の本文のみドラッグ選択およびコンテキストメニューからのコピーが可能であること。
- 一覧 Card およびフォーカスビュー中央 Card のタグチップ・日付表示が選択不可であること（タグチップのクリック動作は維持）。
- フォーカスビュー中央 Card 本文内からカード外へドラッグして離してもモーダルが閉じないこと。
- `npm test` および `npm run build` がパスすること。
- 対象範囲の `npx playwright test --project=blink` がパスすること。
