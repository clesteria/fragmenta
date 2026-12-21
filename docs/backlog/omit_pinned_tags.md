# Tags の Pinned 機能をオミットする

- **想定区分（目安）**: MINOR

## 概要

よく使う条件の固定・並び替えは `Decks` で代替できるため、`Tags` のピン留め（`Pinned`）機能を廃止し、`tag_configs` 関連のコードとスキーマを整理する。

> [!NOTE]
> サイドバー `Decks` の選択済み項目非表示化（[hide_selected_decks_in_sidebar.md](./hide_selected_decks_in_sidebar.md)）とあわせて、サイドバーの整理として次バージョン以降で検討する。

## 現状と課題

- `tagConfig` / `tag_configs` / `TagConfig` の参照が `src/` 配下の約 40 ファイル（`src/types/`, `src/domain/`, `src/repositories/`, `src/storage/`, `src/byos/`, `src/stores/`, `src/components/`, テスト・ベンチ）に広がっている。
- `src/components/layout/SidebarTagList.tsx` にピン留め分割・上下移動・区切り線・管理操作が保持されており、`Decks` と役割が重複している。

## 対応方針

- 既存ユーザーへのフォールバックやマイグレーションは考慮せず、UI・ストア・ドメイン・永続化・スキーマまで含めて削除範囲を精査する。
- 関連する単体テスト・ベンチマーク・E2E テストを更新し、設計仕様書を同期する。
