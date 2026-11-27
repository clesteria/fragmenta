# Task 01: `storage` / `byos` 層の未テストモジュール単体テスト補完

## 目的

純粋 TypeScript 層のうち単体テストが未作成のまま残っている `src/storage/` および `src/byos/` のモジュールについてテストを整備し、非 UI 層の回帰防止体制を揃える。

## 要件・仕様

- **`src/storage/snapshotStore.test.ts` の追加**
  - `fake-indexeddb` を用い、`IndexedDbSnapshotStore` の `load` / `save` / `clear`（未保存キーの `null` 返却、上書き保存、削除後の `null` 返却）を検証する。
  - `InMemorySnapshotStore` について、`structuredClone` による返却値・保存値の参照分離を検証する。
- **`src/byos/authClient.test.ts` の追加**
  - `createAuthClient` がプロバイダ種別（`gitlab` / `s3` / `webdav`）および認証方式に応じた `ByosAuthClient` 実装を返すことを検証する。
  - `resolveValidToken` における未ログイン・有効期限内・期限切れリフレッシュ成功・リフレッシュ失敗（セッションクリア）の各分岐をモックで検証する。
- **`src/byos/providerFactory.test.ts` の追加**
  - `createRemoteStorageProvider` が `ByosConfig.provider` に応じて `GitLabStorageProvider` / `S3StorageProvider` / `WebDavStorageProvider` を返すことを検証する。

## 完了条件

- 上記 3 つのテストファイルが追加され、すべてのテストケースがパスすること。
- `npm test` および `npm run build` がパスすること。
