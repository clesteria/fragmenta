# Task 03: S3 連携時の定期自動同期

- **区分**: MINOR

## 目的

外部ストレージ（S3 互換ストレージ）利用時、個人利用を前提として手動 Save のみに頼らず、定期ポーリングのタイミングで未同期変更を自動同期できるようにする。

## 要件・仕様

- **対象と有効化仕様（[TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx) / `viewPreferencesStore.ts` 等）**
  - S3 プロバイダ（`providerType === 's3'`）かつ書き込み権限あり（`s3PublicUrl` のみの公開読み取り設定は対象外）を対象とする。
  - デフォルト ON とし、設定値はローカル UI 状態として保持する。
  - `TopActionBar.tsx` 右上メニュー最下部のストレージ行にオート Sync の ON/OFF トグルアイコンを配置する。
- **実行タイミングと抑止条件（[byosSyncStore.ts](../../../src/stores/byosSyncStore.ts) / [App.tsx](../../../src/App.tsx)）**
  - `hasPendingChanges() === true` かつ抑止解除状態が成立してから 5 秒のデバウンス（`AUTO_PUSH_DEBOUNCE_MS = 5_000`）で `pushPendingChanges()` を自動実行する。
  - 削除 Undo 猶予中（`deleteUndo !== null`）、モーダル編集中（`isAnyModalOpen()`）、コンフリクト発生中（`syncConflict !== null`）は自動 push を抑止する。
  - 競合時は既存の Strong ETag（`If-Match`）と `syncConflict` 解消フローへフォールバックさせる。
  - オート Sync が有効かつ認証エラーで停止していない間は、画面下部の未同期変更トースト（`PendingSyncToast`）を非表示にする（停止中やオフ時は表示を維持する）。
- **失敗時の再試行・停止・復帰・排他ルール**
  - 一時的なネットワーク／サーバーエラーで自動 push に失敗した場合は 5 秒での連続リトライは行わず、既存の 30 秒ポーリング（`POLLING_INTERVAL_MS`）で再試行する。
  - `hasPendingChanges() === true` の間や通信中（In-flight）は通常の受信ポーリング（`syncFromRemote`）を抑止し、Push と Pull が競合しないよう排他制御する。
  - オフライン（`navigator.onLine === false`）時は実行をスキップし、オンライン復帰で自動再開する。
  - `RemoteAuthError` 等の認証・権限エラー（非一時的エラー）を検知した場合は自動同期を停止して警告を表示し、ページリロードのほか Storage 設定の再保存／手動同期成功時に自動再開する。
- **テスト整備**
  - `byosSyncStore` 周辺および設定トグルの自動同期実行・抑止・停止／復帰動作の単体テストを追加する。

## 完了条件

- S3 書き込み可能設定かつオート Sync ON のとき、未同期変更があり非抑止状態になって 5 秒後に自動 push され、オート Sync 稼働中は `PendingSyncToast` が非表示になること（公開読み取り専用 S3 や他プロバイダでは自動 push が動かないこと）。
- `deleteUndo` 中やモーダル編集中は自動 push が抑止され、一時エラー時は 30 秒ポーリングで再試行、認証エラー時は停止して警告が表示されること。
- `npm test` および `npm run build` がパスすること。
