# Task 05: 遅延ロードモーダルの初回フォーカス遷移時の点滅解消

## 目的

起動・リロード後の初回フォーカス表示時に、`ModalLoadingFallback` の暗幕と `CardChainFocusModal` のフェードイン（`animate-focus-overlay`）が競合して画面が一瞬明転・点滅する問題を解消する。

## 発生経緯

- `aac0b56`（`feat(ui): add loading skeleton during initial load and sync`）で `Suspense` フォールバック用の `ModalLoadingFallback`（即時表示・暗幕 `bg-black/50` 付き）が導入された（後に `de17059` で `AppModals.tsx` へ抽出）。
- `48e8c62`（`feat(modal): add subtle transition animations to NoteChainFocusModal`、現 `CardChainFocusModal`）でフォーカスモーダルのオーバーレイに `animate-focus-overlay`（`opacity: 0 → 1`、150ms）が追加された。
  - 他の遅延ロードモーダルには `animate-focus-overlay` が付いていないため、暗幕が途切れる点滅は `CardChainFocusModal` のみで発生する。
- v1.4.0 Task 03（`4338137`、`feat(ui): separate card selection mode and unify cursor FAB actions`）でカードの通常クリックがフォーカス表示に変更されたことで、起動・リロード直後の最初のクリックで必ず点滅が顕在化するようになった。

## 要件・仕様

- **`ModalLoadingFallback` の遅延表示**
  - 対象: [LoadingStates.tsx](../../../src/components/layout/LoadingStates.tsx)（および必要に応じた純粋ロジック / 単体テスト）
  - `ModalLoadingFallback` はマウント直後には暗幕・スピナーを描画せず、一定時間（150〜200ms 程度）経過しても読み込みが完了しない場合にのみ表示する。
  - タイマー（`setTimeout`）は `onCleanup` で必ず解放する。
  - 初期バンドルサイズを増やす静的 import 化や、低速回線時に無反応となる `fallback={null}` は採用しない。

## 完了条件

- 通常時（キャッシュ済み・高速なチャンク読み込み）の初回フォーカス遷移で、`ModalLoadingFallback` の暗幕が一瞬挟まる点滅が発生しないこと。
- 遅延時間を超過した読み込み待ち状態では、従来どおり `ModalLoadingFallback` のローディング表示が出ること。
- `ModalLoadingFallback` の遅延表示・クリーンアップを検証する単体テストが整備されていること。
- `npm test`、`npm run build`、`npm run lint`、`npm run format:check`、および `npx playwright test --project=blink` がパスすること。
