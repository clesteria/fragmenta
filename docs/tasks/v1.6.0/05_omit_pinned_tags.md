# Task 05: Tags の Pinned 機能をオミットする

## 目的

よく使う条件の固定・並び替えは `Decks` で代替できるため、`Tags` のピン留め（`Pinned`）機能を廃止し、`tag_configs` 関連のコードとスキーマを整理する。

> [!NOTE]
> サイドバー `Decks` の選択済み項目非表示化（[04_hide_selected_decks_in_sidebar.md](./04_hide_selected_decks_in_sidebar.md)）とあわせて、サイドバーの整理として実施する。

## 要件・仕様

- **関連コード・スキーマの削除**
  - `tagConfig` / `tag_configs` / `TagConfig` の参照（`src/types/`, `src/domain/`, `src/repositories/`, `src/storage/`, `src/byos/`, `src/stores/`, `src/components/`, テスト・ベンチ）を精査し、不要なコードとスキーマを削除する。
  - [src/components/layout/SidebarTagList.tsx](../../../src/components/layout/SidebarTagList.tsx) のピン留め分割・上下移動・区切り線・管理操作を削除する。
  - 既存ユーザーへのフォールバックやマイグレーションは考慮しない。
- **テスト・設計書の更新**
  - 関連する単体テスト・ベンチマーク・E2E テストを更新する。
  - [docs/design_spec.md](../../design_spec.md) を同期する。

## 完了条件

- `Tags` のピン留め機能および `tag_configs` / `TagConfig` 関連のコード・スキーマが整理されていること。
- `docs/design_spec.md` が同期されていること。
- `npm test` および `npm run build` がパスすること。
- E2E テストを追加・変更した場合は、対象 spec がパスすること。
