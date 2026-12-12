---
name: git-commit
description: >-
  Use this skill when the user asks to stage changes, create a git commit,
  or merge a branch in this repository.
---

# Git コミット規約

このリポジトリでコミットを作成する際は、以下の手順とメッセージ規約に従う。

## 事前確認手順

1. `git status` と `git diff`（ステージ済みは `git diff --cached`）で変更対象を確認し、無関係なファイルや機密情報（`.env` 等）が含まれていないか検証する。
2. ソースコード（`src/` や `scripts/` 等）を変更した場合は、コミット前に以下を実行してパスすることを確認する（ドキュメントのみの修正時は省略可）。
   - `npm test`
   - `npm run build`
3. 1 コミット 1 関心事を基本とし、関連する変更だけをステージする（`git add <paths>`）。

## コミットメッセージ形式

Conventional Commits に準拠し、英語・命令形で記述する。

```text
<type>(<scope>): <imperative summary>
```

- **主な `type`**:
  - `feat`: 新機能追加
  - `fix`: バグ修正
  - `docs`: ドキュメント（`docs/backlog/`, `docs/tasks/`, `docs/design_spec.md`, `README.adoc` 等）
  - `perf`: パフォーマンス・バンドルサイズ改善
  - `refactor`: 振る舞いを変えない整理
  - `test`: テストの追加・修正
  - `ci` / `build` / `chore`: CI 設定・ビルド・雑務
- **主な `scope` 例**:
  - `ui`, `byos`, `domain`, `storage`, `build`, `bundle`, `backlog`, `phaseN`
- **例**:
  - `feat(ui): add loading skeleton during initial load and sync`
  - `docs(backlog): add OWASP Top 10 security review items`
  - `docs(phase10): add Task 05 disclaimer documentation and modal tab spec`

## マージコミット規約

ブランチを `main` 等へ統合する際は、`--no-ff` でマージコミットを作成し、メッセージは Conventional Commits ではなく Git 標準形式（`--no-edit` 相当）で記述する。

```text
Merge branch '<branch>'
```

- **例**:
  - `Merge branch 'v.1.0.1'`
  - `Merge branch 'phase31'`
