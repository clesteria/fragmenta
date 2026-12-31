---
name: version-task
description: >-
  Use this skill when the user asks to create, plan, or execute a version task
  under docs/tasks/vX.Y.Z/.
---

# Version タスク設計・進行ルール

`docs/tasks/vX.Y.Z/` 配下のタスク定義作成および実装進行は、以下のルール・テンプレートに従う。

## ファイル配置と命名

- **ディレクトリ**: [docs/design_spec.md](../../../docs/design_spec.md) のバージョニング基準（厳密な SemVer ではなく、データ互換性・新機能規模・既存調整に基づく読み替え）に従い、`docs/tasks/v<X>.<Y>.<Z>/`（例: `docs/tasks/v1.0.1/`, `docs/tasks/v1.1.0/`）に直接配置する。`v0` 期のアーカイブは `docs/tasks/v0/` に残す。
  - `MAJOR`: バックエンド追加レベルの抜本的なアーキテクチャ変更、アプリ全体の概念・構造の作り直し（スキーマやローカルデータの破壊的変更だけでは上げない）
  - `MINOR`: まとまった新機能の追加、新しい操作体系・モードの導入
  - `PATCH`: バグ修正、既存機能の使い勝手・配置・見た目の調整（直近リリースの補足・磨き込みを含む）
- **複数タスクの同梱**: 1 つのリリースバージョン（PATCH や MINOR）に複数の関連・独立タスクを含める場合は、同じ `docs/tasks/vX.Y.Z/` 配下に連番で複数ファイルを配置してよい（コミットは 1 関心事単位で分ける）。
- **バージョン未確定時の扱い**: 対象バージョンが未確定の課題・検討事項は `docs/backlog/` 直下に置き、バージョンを決めてから `docs/tasks/vX.Y.Z/` へ振り分ける。
- **ファイル名**: `<NN>_<snake_case>.md`（`NN` は 2 桁ゼロ埋め連番。例: `01_fullscreen_loading_spinner.md`）
- **小規模保守タスクの扱い**: 軽微なバグ修正・依存更新・単発リファクタリング等ではタスクファイルを作成せず、コミット単位で完結させてよい。

## タスク仕様書テンプレート

```markdown
# Task <NN>: <日本語タイトル>

## 目的

<解決したい課題と達成目標を 1〜3 文で記述>

## 要件・仕様

- **<項目名>**
  - <具体的な仕様・変更対象ファイル・実装方針>

## 完了条件

- <検証可能な受け入れ条件>
- `npm run format:check`、`npm run lint`（または `npx eslint <変更対象>`）、`npm test`、および `npm run build` がパスすること。
- E2E テストを追加・変更した場合、またはストア層・リポジトリ層等の結合面を変更した場合は、対象範囲の `--project=blink` E2E がパスすること。
```

## 進行・同期ルール

1. **依存順と整合性の優先**: バージョン振り分けやタスク順序を決める際は、`AGENTS.md` の「設計・実装判断の方針」に従い、仕様が先に固まっている項目を前倒しするのではなく、土台（保存基盤・データ構造・共通規約）→ 依存する機能の順で配置する。
2. **バックログの整理**: `docs/backlog/` から昇格させてタスク化した項目は、重複管理を防ぐため元の `docs/backlog/<name>.md` を削除する。
3. **仕様先行と実装分離**: 新規機能やまとまった改修では、タスク定義の追加（`docs/tasks/vX.Y.Z/`）と実装コミットを分けて管理するのを基本とする。
4. **ドキュメント同期との役割分担**: `docs/design_spec.md`・`README.adoc`・`README_ja.adoc`・`docs/assets/readme-hero.webp`・`src/repositories/sampleData.ts` の反映は原則として各タスクでは行わず、[version-close](../version-close/SKILL.md) でまとめて実施する（後続タスクの前提になる等、途中で更新が必要な場合のみ例外）。
5. **完了検証**: 実装完了時は `npm run format:check`（整形差分がある場合は対象ファイルを整形して解消する）、`npm run lint`（または変更対象に対する `npx eslint <変更対象>`。検出されたエラー・警告はそのタスク内で解消し、後続や `version-close` へ先送りしない）、`npm test`（ドメイン／リポジトリ単体テスト）、および `npm run build`（型チェック・CSP 注入・`THIRD-PARTY-LICENSES.txt` 生成・チャンク分割ビルド）が通ることを確認する。当該タスクで E2E テスト（`e2e/*.spec.ts`）を追加・変更した場合は、`npm run build` 後に `npx playwright test <対象spec> --project=blink` を実行し、対象 spec がパスすることも確認する。また、E2E を変更しないタスクであっても、`src/stores/`・`src/repositories/`・`src/byos/`・`src/storage/`・`src/hooks/`・`src/App.tsx` のランタイム分岐・状態遷移・永続化・同期・レイヤ間契約を変更し、単体テストだけでは結合影響を網羅できない場合は、`npm run build` 後に `npx playwright test --project=blink`（影響範囲が明確に絞れる場合は `<対象spec>`）を実行する。純粋関数・型定義のみ・コメント修正はこの対象外とする。E2E フルスイート・`audit` 等の総合検証は [version-close](../version-close/SKILL.md) で実施する（`npm run lint` は各タスクで実施済みでも `version-close` で再度全体実行する）。
