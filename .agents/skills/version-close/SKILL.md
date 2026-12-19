---
name: version-close
description: >-
  Use this skill when the user asks to wrap up or close a version release (code
  cleanup and refactoring check, build/test/lint verification,
  README/design_spec/sampleData sync, and commits).
---

# Version 締めくくり手順

対象バージョン（`docs/tasks/vX.Y.Z/`）の実装タスク完了後、`main` へのマージ前（またはリリース完了時）に行う締めくくり作業は、以下の順序で実施する。各コミットの作成は [git-commit](../git-commit/SKILL.md) の規約に従う。

## 手順

1. **不要コード・テストの整備、リファクタリング確認**
   - 当該バージョンの変更差分・追加ファイルを確認し、未使用の state・関数・import などの不要コードや重複ロジックがないか点検する。
   - **未参照エクスポート・デッドコード監査**: 変更ファイルだけでなく、過去の仕様変更・機能削除で取り残された未参照の `export`（本番コードから参照されない、またはテストコードからのみ参照される不要関数・定数・コンポーネント・型定義）や未使用ファイルがないかを確認する。
   - 変更差分のスタイル記述（TSX の `className` および CSS）を点検し、色・反復サイズの直書きや `[var(--th-*)]` の生参照、重複した長大なクラス列が残っていないか（`@theme` トークンや UI プリミティブへ適切に抽象化されているか）を確認する。
   - 必要に応じてリファクタリングおよび単体テスト（`src/**/*.test.ts`）の整備を行う。
   - **テスト形骸化監査**:
     - 毎バージョン（PATCH 含む）: 当該バージョンで追加・変更した単体テストおよび E2E テストを対象に、弱いアサーション・存在しない UI ラベルへの `toBeHidden()`・`if` 分岐による検証スキップ・エラー握りつぶし等の「テストを通すためだけの形骸化」がないか点検する。
     - MINOR リリース時（`vX.Y.0`）: 既存を含む全テストファイル（`src/**/*.test.ts`, `scripts/**/*.test.ts`, `e2e/*.spec.ts`）を対象に同様の棚卸し監査を実施する（UI 文言変更や仕様変更に追従できていない既存テストの検出を目的とする）。
2. **ビルド・テスト・lint・フォーマット・脆弱性チェックの実行（1 回目）**
   - 以下をすべて実行し、エラーおよび既知脆弱性がないことを確認する。
     - `npm run format:check`（整形差分がある場合は `npx prettier --write .` で整形する）
     - `npm test`
     - `npm run lint`
     - `npm run build`
     - `npm audit`（脆弱性が検出された場合は、対応可否を確認し、即時対応しないものはバックログ化する）
3. **コード確認・整備のコミット作成**
   - 手順 1 で変更が発生した場合のみ、関連変更をステージしてコミットを作成する（変更がなければスキップする）。
4. **ドキュメント・サンプルデータの反映**
   - 当該バージョンでの追加・更新内容から反映すべき事項を確認し、必要に応じて以下を更新する（リリース時は `package.json` のバージョン整合も確認する）。
     - `README.adoc` / `README_ja.adoc`
     - `docs/design_spec.md`
     - `src/repositories/sampleData.ts`
5. **ビルド・テスト・lint・フォーマットの実行（2 回目）**
   - 手順 4 の更新（特にサンプルデータの変更等）を含めて問題がないか確認するため、以下をすべて再実行する。
     - `npm run format:check`
     - `npm test`
     - `npm run lint`
     - `npm run build`
6. **ドキュメント更新のコミット作成**
   - 手順 4 で変更が発生した場合のみ、関連変更をステージしてコミットを作成する（変更がなければスキップする）。
