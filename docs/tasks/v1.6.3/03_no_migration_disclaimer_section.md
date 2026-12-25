# Task 03: アプリ内免責事項へのマイグレーション非保証セクション追加

## 目的

`v1.6.2` で `README.adoc` に追記した `Schema Changes & No Migration Guarantee` をアプリ内 `Disclaimer` タブ（`src/domain/disclaimer.ts`）へ反映し、README とアプリ内表示の整合を取る。`Demo Environment` の注意はセルフホスト利用者の誤認を避けるため本タスクには含めず、Task 04 でデモビルド限定表示として扱う。

## 要件・仕様

- **免責セクションの追加（`src/domain/disclaimer.ts`）**
  - `DISCLAIMER_SECTIONS` に全環境共通の「バージョン間の自動マイグレーション非保証」セクション（日英）を追加する。
  - 内容の基準は `README.adoc` の `Schema Changes & No Migration Guarantee` と揃える。
    - バージョン間の自動データマイグレーションは保証しないこと。
    - ローカルデータ（`localStorage` / `IndexedDB`）およびリモートデータ（BYOS）の双方に破壊的スキーマ変更が入る可能性があること。
    - デプロイ・バージョン更新前に `Export` 機能で Workspace をバックアップすること。
  - 既存の文体（英語: Sentence case、日本語: だ・である調、UI 概念名 `Workspace` / `BYOS` / `Export` は英語表記）に合わせる。
  - `Demo Environment` に関する文言は `DISCLAIMER_SECTIONS` に含めない。
- **テスト**
  - `src/domain/disclaimer.test.ts` を更新し、追加したセクションが日英双方のタイトル・本文を持つことを確認する。

## 完了条件

- `src/domain/disclaimer.ts` の `DISCLAIMER_SECTIONS` に `Schema Changes & No Migration Guarantee` 相当の日英セクションが追加され、`Demo Environment` セクションが含まれていないこと。
- `npm test` および `npm run build` がパスすること。
