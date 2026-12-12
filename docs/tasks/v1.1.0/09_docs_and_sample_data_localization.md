# Task 09: ドキュメントとサンプルデータの英語対応・同期

## 目的

`v1.1.0` のハイブリッド言語仕様に合わせて、[README.adoc](../../../README.adoc)、[design_spec.md](../../design_spec.md)、および初期サンプルデータを更新し、ドキュメントと実装を完全に同期させる。

## 要件・仕様

- **サンプルデータの英語化**
  - [sampleData.ts](../../../src/repositories/sampleData.ts) および [sampleWorkspaces.ts](../../../src/repositories/sampleWorkspaces.ts) のサンプルカード本文・サンプルワークスペース名を英語化し、英語ベース UI での初回起動体験を統一する（関連する単体テスト・E2E テストがあれば追従）。
- **`README.adoc` / `docs/design_spec.md` の同期**
  - [README.adoc](../../../README.adoc) の UI 説明・スクリーンショット・`VITE_*` 環境変数一覧（言語初期値設定）を更新する。
  - [design_spec.md](../../design_spec.md) に言語設定ストア・辞書モジュール・ハイブリッド言語方針・UI（`Card`）とデータ（`Note`）の命名境界の仕様を同期する。

## 完了条件

- サンプルデータが英語化され、初回表示で日本語サンプルが混在しないこと。
- [README.adoc](../../../README.adoc) と [design_spec.md](../../design_spec.md) が `v1.1.0` の実装と一致していること。
- `npm test` および `npm run build` がパスすること。
