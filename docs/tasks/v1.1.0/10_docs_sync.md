# Task 10: ドキュメントの同期

## 目的

`v1.1.0` のハイブリッド言語仕様およびサンプルデータ運用に合わせて、[README.adoc](../../../README.adoc)（英語版）・`README_ja.adoc`（日本語版）と [design_spec.md](../../design_spec.md) を最新の実装と完全に同期させる。

## 要件・仕様

- **`README.adoc` / `README_ja.adoc` のバイリンガル化と更新**
  - 既存の日本語版 [README.adoc](../../../README.adoc) を `README_ja.adoc` へ移動・更新し、英語に翻訳した内容を新たに [README.adoc](../../../README.adoc) として作成する（先頭等で相互リンクを設定する）。
  - 機能サマリ・ビルド・デプロイ・免責のスコープを維持しつつ、日英双方で UI 説明・`VITE_*` 環境変数一覧（`VITE_DEFAULT_LOCALE`）を更新する。
  - マニュアルやサンプルはデプロイ後に初期投入されるデータ内に存在すること、および使用開始後にマニュアルを再参照する場合はプライベートウィンドウ等で同 URL を開くことを明記する（詳細操作はアプリ内サンプルへ委ねる）。
  - [version-close](../../../.agents/skills/version-close/SKILL.md) 等のスキル記載に `README_ja.adoc` を更新対象として追記する。
- **`docs/design_spec.md` の更新**
  - 言語設定ストア（`localeStore`）・辞書モジュール（`i18n.ts`）・ハイブリッド言語方針・UI（`Card`）とデータ（`Note`）の命名境界・初回シード時の言語別サンプル投入仕様を同期する。

## 完了条件

- [README.adoc](../../../README.adoc)、`README_ja.adoc`、および [design_spec.md](../../design_spec.md) が `v1.1.0` の実装と一致していること。
- `npm test` および `npm run build` がパスすること。
