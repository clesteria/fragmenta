# `storage` / `byos` 層の未テストモジュール単体テスト補完

## 概要
純粋 TypeScript 層のうち、単体テストが未作成のまま残っている `src/storage/` および `src/byos/` のモジュールについてテストを整備し、非 UI 層のテスト網羅性を揃える。

## 現状と課題
- `src/storage/imageStore.ts` には `imageStore.test.ts`（`fake-indexeddb` 使用）がある一方、`src/storage/snapshotStore.ts`（`IndexedDbSnapshotStore`, `InMemorySnapshotStore`）には対応するテストファイルがない。
- `src/byos/` 配下では `src/byos/authClient.ts`（`ByosAuthClient`, `createAuthClient`）および `src/byos/providerFactory.ts`（`createRemoteStorageProvider`）に単体テストがない。

## 対応方針
- `src/storage/snapshotStore.test.ts` を追加し、`fake-indexeddb` を用いて `IndexedDbSnapshotStore` の `load` / `save` / `clear` および `InMemorySnapshotStore` の `structuredClone` による参照分離を検証する。
- `src/byos/authClient.test.ts` を追加し、`createAuthClient` によるプロバイダ別クライアント選択および `resolveValidToken` の期限切れ・リフレッシュ・クリア挙動をモックで検証する。
- `src/byos/providerFactory.test.ts` を追加し、`createRemoteStorageProvider` が `ByosConfig.provider` に応じて正しい `RemoteStorageProvider` 実装を返すことを検証する。
