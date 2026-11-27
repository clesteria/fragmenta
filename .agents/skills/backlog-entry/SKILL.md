---
name: backlog-entry
description: >-
  Use this skill when the user asks to add, update, or organize backlog items
  under docs/backlog/ or docs/backlog/pending/.
---

# Backlog 追加・整理ルール

`docs/backlog/` および `docs/backlog/pending/` へ項目を追加・整理する際は、以下の命名規則・振り分け基準・テンプレートに従う。

## 配置とファイル名
- **ファイル名**: 内容を端的に表す英語の `snake_case.md`（例: `solidjs_migration.md`, `byos_url_scheme_validation.md`）。
- **配置先**:
  - `docs/backlog/<name>.md`: 実装または前向きな検討対象とする項目。
  - `docs/backlog/pending/<name>.md`: 対応の妥当度が低い項目、前提条件（静的 SPA・外部 API 仕様等）により当面見送る項目、または棄却理由を記録して残す項目。

## 運用ルール
- 1 つの関心事・課題につき 1 ファイルを作成する（複数項目を 1 ファイルに混ぜない）。
- 関連する既存バックログが `docs/backlog/pending/` 等にある場合は、`> [!NOTE]` で相互参照を記載する。
- `docs/tasks/phaseN/` へ昇格してタスク化された項目は、`docs/backlog/` から削除する。

## テンプレート

### 通常項目（`docs/backlog/<name>.md`）
```markdown
# <日本語タイトル>

## 概要
<目的と対象範囲を 1〜3 文で簡潔に記述>

## 現状と課題
- <関連ファイルパスやシンボル名を挙げて現状の問題点を箇条書き>

## 対応方針
- <実装・検証の方針や留意事項を箇条書き>
```

### 保留・棄却項目（`docs/backlog/pending/<name>.md`）
```markdown
# <日本語タイトル>

## 概要
<検討対象の概要を簡潔に記述>

## 保留理由（対応の妥当度が低い背景）
- <静的 SPA 前提・UX トレードオフ・外部仕様制約など、見送る根拠を具体的に箇条書き>
```
