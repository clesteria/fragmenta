# Task 02: パーマリンク・共有・起動時ライフサイクルの分離

## 目的

`src/App.tsx` に直書きされているパーマリンク復元・共有ハンドラ・起動時画像 GC・タイトル同期・環境警告通知などのアプリライフサイクル処理を `src/hooks/` へ分離し、`App.tsx` の見通しと単体テスト可能性を高める。

## 要件・仕様

- **切り出し対象（`src/App.tsx` → `src/hooks/`）**
  - パーマリンク制御（`pendingPermalink` の初期化・`createEffect` による復元遷移・URL クエリ除去・`handleShareNote`）を専用フック（例: `src/hooks/useNotePermalink.ts`）へ分離する。
  - 起動時ライフサイクル（`publicEnvResolution.warning` 通知、`isStartupLoading` 判定、起動時孤立画像 GC `hasRunStartupImageGc`、`document.title` 同期）を専用フック（例: `src/hooks/useAppLifecycle.ts` 等）へ分離する。
  - `src/hooks/index.ts` のエクスポートを整理する。
- **悪化リスクが顕在化しない方針（SolidJS パフォーマンス維持）**
  - フックの戻り値を 1 つの大きな `createMemo(() => ({ ... }))` オブジェクトで束ねず、個別の Signal アクセサ／関数として返し、下流の再評価粒度を維持する。
  - 分割前後で `createEffect` の数・監視対象を増やさず、既存の制御フロー（早期 return・非同期実行境界）を維持する。
  - 仕様や UI 挙動を変更しない純粋なリファクタリングに徹する。
- **テストとベンチマーク検証**
  - 分離したフックに対し、`createRoot` + `dispose` を用いた単体テスト（`src/hooks/*.test.ts`）を追加する。
  - 実装後に `npm run bench:unit` および `npm run bench:e2e` を取得し、Task 01（`docs/tasks/v1.3.3/01_baseline_benchmark.md`）の基準値と比較して有意な性能悪化がないことを確認する。

## 完了条件

- パーマリンク・共有・起動時ライフサイクル処理が `src/hooks/` へ分離され、対応する単体テストがパスすること。
- `npm test`、`npm run lint`、`npm run build`、および関連 E2E テストがパスすること。
- `npm run bench:unit` および `npm run bench:e2e` を実行し、Task 01 の結果と比較して悪化がないことを確認していること。
