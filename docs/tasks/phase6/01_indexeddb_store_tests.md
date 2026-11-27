# Task 01: `IndexedDbImageStore` 自動テスト基盤の導入

## 目的

テスト用モック（`InMemoryImageStore`）だけでなく、実運用の `IndexedDbImageStore` 自体を Vitest 上で直接検証できるテスト基盤を整備し、後続のキャッシュ不具合修正および LRU 管理の回帰を防止する。

## 要件・仕様

- **IndexedDB モック環境の導入**
  - `fake-indexeddb` を `devDependencies` に追加し、`IndexedDbImageStore` の単体テストを実行可能にする。
- **現行挙動の基本テスト整備**
  - [imageStore.test.ts](src/storage/imageStore.test.ts) に `IndexedDbImageStore` のテストスイートを追加し、`save` / `get` / `delete` / `evictLru` の基本動作を検証する。
  - テストケースごとに独立したクリーンな IndexedDB 状態で検証できるようにする。

## エッジケース・制約

- 本番ビルド（`src/` のバンドルサイズやランタイム依存）には `fake-indexeddb` を混入させないこと。
- 既存の `InMemoryImageStore` および `selectLruEvictionIds` のテストをすべて維持すること。

## 完了条件

- Vitest 上で `IndexedDbImageStore` の読み書き・削除・LRU 退避テストが安定してパスすること。
