# Task 04: デモ起動時の owned scope 内リアクティブ書き込みエラーを解消する

## 目的

`VITE_IS_DEMO=true npm run dev` でアプリを開いた際に発生する SolidJS 2.0 の `[REACTIVE_WRITE_IN_OWNED_SCOPE]` エラーを解消し、開発モードでもデモ環境を正常に起動できるようにする。

## 要件・仕様

- **原因箇所**
  - [src/App.tsx](../../../src/App.tsx) の `App()` 本体（owned scope）で `import.meta.env.VITE_IS_DEMO === 'true'` のときに `pushPersistentNotification(buildDemoNoticeNotification())` を同期呼び出ししており、[src/stores/notificationsStore.ts](../../../src/stores/notificationsStore.ts) 内の `setNotifications` が書き込まれることで開発モードの診断エラーになる。
- **修正方針**
  - [src/App.tsx](../../../src/App.tsx) の `pushPersistentNotification(buildDemoNoticeNotification())` の呼び出しを `onSettled` 内へ移し、コンポーネント本体の同期実行中にリアクティブ状態へ書き込まない構造にする。
  - [src/stores/notificationsStore.ts](../../../src/stores/notificationsStore.ts) の公開 API は変更しない（初期値渡し案は `alsoToast: true` による初回トーストと自動消去タイマーが発火しないため採用しない）。
  - デモ通知の文面・表示条件（`VITE_IS_DEMO === 'true'` 時のみ）、トースト（`alsoToast: true`）・通知ベル一覧の通知（`dismissible: true`）・常時表示の `DEMO` バッジの現行仕様は維持する。
- **テスト**
  - 回帰防止として、[src/stores/notificationsStore.test.ts](../../../src/stores/notificationsStore.test.ts) に `createRoot` 内の `onSettled` から `pushPersistentNotification` を呼び出した際に開発モードでエラーにならず、通知・トーストの両方へ反映される単体テストを追加する。

## 完了条件

- `VITE_IS_DEMO=true npm run dev` でアプリを開いた際に、コンソールに `[REACTIVE_WRITE_IN_OWNED_SCOPE]` エラーが発生せず、トースト・通知ベル一覧・`DEMO` バッジが現行仕様通りに表示されること。
- `npm test`・`npm run lint`・`npm run build` がパスすること。
- 対象範囲の `--project=blink` E2E（[e2e/demo-build.spec.ts](../../../e2e/demo-build.spec.ts)・[e2e/byos-recovery-and-images.spec.ts](../../../e2e/byos-recovery-and-images.spec.ts)）がパスすること。
