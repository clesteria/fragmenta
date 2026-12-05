# 画像ライトボックスのスワイプ解除閾値と追従感の見直し

## 概要

画像ライトボックスのモバイルスワイプ操作において、指に追従する一体感を高めるため、画像が画面外へ十分に引き出されるまで閉じる判定を遅らせるようスワイプ解除閾値を見直す。

## 現状と課題

- [lightboxSwipeUtils.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/modal/lightboxSwipeUtils.ts) では `SWIPE_DISMISS_DISTANCE_PX = 96` に設定されており、比較的短い移動距離で解除判定が成立する。
- [ImageLightboxModal.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/modal/ImageLightboxModal.tsx) はタップ操作（オーバーレイクリック・閉じるボタン）でも即座に閉じることが可能であるため、スワイプ操作では「動かしている実感・一体感」を優先し、より画面端へはみ出る程度まで引き出してから遷移する余地がある。

## 対応方針

- `lightboxSwipeUtils.ts` の `SWIPE_DISMISS_DISTANCE_PX`（および必要に応じて速度判定 `SWIPE_DISMISS_VELOCITY_PX_PER_MS`・背景透過率計算の基準距離）を引き上げ、画像が十分に画面外へ逃げてから解除されるように調整する。
- `prefersReducedMotion()` 時の分岐（ドラッグ追従は維持し、離した後の高速フリングのみスキップする）は現状維持をベースとしつつ、閾値変更後の実機操作感を確認する。
- `lightboxSwipeUtils.test.ts` 等の関連ユニットテストを更新する。
