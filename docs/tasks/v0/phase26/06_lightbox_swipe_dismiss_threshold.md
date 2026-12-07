# Task 06: 画像ライトボックスのスワイプ解除閾値と追従感の見直し

## 目的

画像ライトボックスのモバイルスワイプ操作において、タップ操作でも即座に閉じられる前提のもと、スワイプ時は画像が画面端へ十分に引き出されるまで解除判定を遅らせることで操作の一体感を高める。

## 要件・仕様

- **スワイプ解除閾値の引き上げ**
  - [lightboxSwipeUtils.ts](../../../../src/components/modal/lightboxSwipeUtils.ts) の `SWIPE_DISMISS_DISTANCE_PX`（および必要に応じて `SWIPE_DISMISS_VELOCITY_PX_PER_MS`・`computeSwipeBackdropOpacity` の基準距離）を引き上げ、画像が画面外へしっかりはみ出る程度まで引き出してから解除されるように調整する。
- **reduced-motion 分岐の扱い**
  - [ImageLightboxModal.tsx](../../../../src/components/modal/ImageLightboxModal.tsx) の `prefersReducedMotion()` 時の挙動（ドラッグ追従は維持し、離した後の高速フリングのみスキップする）は現状維持をベースとし、閾値変更後の操作感を確認する。
- **単体テスト更新**
  - [lightboxSwipeUtils.test.ts](../../../../src/components/modal/lightboxSwipeUtils.test.ts) を新閾値に合わせて更新する。

## 完了条件

- スワイプ解除閾値が引き上げられ、短いドラッグではキャンセルされ十分に引き出した場合に解除されること。
- 関連テストおよび `npm test` / `npm run build` がパスすること。
