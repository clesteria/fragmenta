# Task 03: S3 連携時の定期自動同期

- **区分**: MINOR

## 目的

外部ストレージ（S3 互換ストレージ）利用時、個人利用を前提として手動 Save のみに頼らず、定期ポーリングのタイミングで未同期変更を自動同期できるようにする。

## 要件・仕様

- **対象と有効化仕様（[TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx) / `viewPreferencesStore.ts` 等）**
  - S3 プロバイダ（`providerType === 's3'`）かつ書き込み権限あり（`s3PublicUrl` のみの公開読み取り設定は対象外）を対象とする。
  - デフォルト ON とし、設定値はローカル UI 状態として保持する。
  - `TopActionBar.tsx` 右上メニュー最下部のストレージ行にオート Sync の ON/OFF トグルアイコンを配置する。
- **実行タイミングと抑止条件（[byosSyncStore.ts](../../../src/stores/byosSyncStore.ts)）**
  - 既存の 30 秒ポーリング（`POLLING_INTERVAL_MS`）と同タイミングで `hasPendingChanges() === true` の場合に `pushPendingChanges()` を自動実行する。
  - 削除 Undo 猶予中（`deleteUndo !== null`）、モーダル編集中（`isAnyModalOpen()`）、コンフリクト発生中（`syncConflict !== null`）は自動 push を抑止する。
  - 競合時は既存の Strong ETag（`If-Match`）と `syncConflict` 解消フローへフォールバックさせる。
- **失敗時の再試行・停止・復帰ルール**
  - 一時的なネットワーク／サーバーエラーは 30 秒ポーリングのまま再試行する。
  - オフライン（`navigator.onLine === false`）時はポーリング実行をスキップし、オンライン復帰で自動再開する。
  - `RemoteAuthError` 等の認証・権限エラー（非一時的エラー）を検知した場合は自動同期ポーリングを停止して警告を表示し、ページリロードのほか Storage 設定の再保存／手動同期成功時に自動再開する。
- **テスト整備**
  - `byosSyncStore` 周辺および設定トグルの自動同期実行・抑止・停止／復帰動作の単体テストを追加する。

## 完了条件

- S3 書き込み可能設定かつオート Sync ON のとき、30 秒ポーリングで未同期変更が自動 push され、公開読み取り専用 S3 や他プロバイダでは自動 push が動かないこと。
- `deleteUndo` 中やモーダル編集中は自動 push が抑止され、認証エラー時はポーリングが停止して警告が表示されること。
- `npm test` および `npm run build` がパスすること。
