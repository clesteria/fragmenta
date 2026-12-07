---
name: phase-task
description: >-
  Use this skill when the user asks to create, plan, or execute a phase task
  under docs/tasks/phaseN/.
---

# Phase タスク設計・進行ルール

`docs/tasks/phaseN/` 配下のタスク定義作成および実装進行は、以下のルール・テンプレートに従う。

## ファイル配置と命名

- **ディレクトリ**: 進行中のバージョンは `docs/tasks/phase<N>/`（例: `docs/tasks/phase10/`）に配置し、メジャーバージョンの節目で `docs/tasks/v<M>/`（例: `docs/tasks/v0/`）へアーカイブする。
- **ファイル名**: `<NN>_<snake_case>.md`（`NN` は 2 桁ゼロ埋め連番。例: `01_default_favicon_and_head_meta.md`）
- **小規模保守タスクの扱い**: 軽微なバグ修正・依存更新・単発リファクタリング等では連番 Phase を増やさず、コミット単位で完結させる。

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
- `npm test` および `npm run build` がパスすること。
```

## 進行・同期ルール

1. **バックログの整理**: `docs/backlog/` から昇格させてタスク化した項目は、重複管理を防ぐため元の `docs/backlog/<name>.md` を削除する。
2. **仕様先行と実装分離**: 新規フェーズや機能追加では、タスク定義の追加（`docs/tasks/phase<N>/`）と実装コミットを分けて管理するのを基本とする。
3. **設計書の同期**: アーキテクチャ・データモデル・環境変数・セキュリティ仕様に影響する変更を行った場合は、[docs/design_spec.md](../../../docs/design_spec.md)（および必要に応じ `README.adoc`）を合わせて更新する。
4. **完了検証**: 実装完了時は `npm test`（ドメイン／リポジトリ単体テスト）および `npm run build`（型チェック・CSP 注入・`THIRD-PARTY-LICENSES.txt` 生成・チャンク分割ビルド）が通ることを確認する。
