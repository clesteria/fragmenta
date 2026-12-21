---
name: backlog-entry
description: >-
  Use this skill when the user asks to add, update, or organize backlog items
  under docs/backlog/, docs/backlog/pending/, or docs/backlog/rejected/.
---

# Backlog 追加・整理ルール

`docs/backlog/`、`docs/backlog/pending/`、および `docs/backlog/rejected/` へ項目を追加・整理する際は、以下の命名規則・振り分け基準・テンプレートに従う。

## 配置とファイル名

- **ファイル名**: 内容を端的に表す英語の `snake_case.md`（例: `solidjs_migration.md`, `byos_url_scheme_validation.md`）。
- **配置先**:
  - `docs/backlog/<name>.md`: 実装または前向きな検討対象とする項目。
  - `docs/backlog/pending/<name>.md`: 現状は優先度が低いが、前提条件の変化や要望次第で再検討する保留項目。
  - `docs/backlog/rejected/<name>.md`: 実装しないことを決定し、静的 SPA 前提や外部 API 仕様などの棄却理由を記録として残す項目（重複検討の防止用）。

## 運用ルール

- 1 つの関心事・課題につき 1 ファイルを作成する（複数項目を 1 ファイルに混ぜない）。
- 通常項目（`docs/backlog/<name>.md`）には、バージョン振り分け時の目安として本文内に想定区分（`PATCH` / `MINOR` / `OTHER`）を記載する（ファイル名には含めない）。`OTHER` は開発基盤やドキュメント整備などリリースバージョンに依存しない項目を指す。区分は厳密な SemVer ではなく [docs/design_spec.md](../../../docs/design_spec.md) のバージョニング基準に従い、`MINOR` はまとまった新機能・新モード導入、`PATCH` はバグ修正や既存機能の使い勝手・配置・見た目の調整（直近リリースの補足含む）とする。
- 関連する既存バックログが `docs/backlog/pending/` や `docs/backlog/rejected/` 等にある場合は、`> [!NOTE]` で相互参照を記載する。
- `docs/tasks/vX.Y.Z/` へ昇格してタスク化された項目は、`docs/backlog/` から削除する。

## テンプレート

### 通常項目（`docs/backlog/<name>.md`）

```markdown
# <日本語タイトル>

- **想定区分（目安）**: <PATCH | MINOR | OTHER>

## 概要

<目的と対象範囲を 1〜3 文で簡潔に記述>

## 現状と課題

- <関連ファイルパスやシンボル名を挙げて現状の問題点を箇条書き>

## 対応方針

- <実装・検証の方針や留意事項を箇条書き>
```

### 保留項目（`docs/backlog/pending/<name>.md`）

```markdown
# <日本語タイトル>

## 概要

<検討対象の概要を簡潔に記述>

## 検討メモ・課題

- **保留理由**:
  - <現状保留とする理由を箇条書き>
- **再検討の条件**:
  - <どのような前提変化や要望があれば再検討するかを箇条書き>
```

### 棄却項目（`docs/backlog/rejected/<name>.md`）

```markdown
# <日本語タイトル>

## 概要

<検討対象の概要を簡潔に記述>

## 棄却理由（実装しない背景）

- <静的 SPA 前提・UX トレードオフ・外部仕様制約など、実装しない根拠を具体的に箇条書き>
```
