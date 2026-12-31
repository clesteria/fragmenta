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
   - **スタイル・規約監査（二段構え）**:
     - **毎バージョン（PATCH 含む）— 機械的全走査**: `npm run lint`（レイヤ分離・セキュリティ・`className` 混入・`[var(--th-*)]` 生参照を自動検査）および以下の全件走査を実行する。
       - レイヤ違反（`src/domain/`, `src/repositories/`, `src/byos/`, `src/storage/` からの `solid-js` や UI 層 import）— `npm run lint` で自動検査
       - セキュリティ（`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, `eval`, `new Function`）— `npm run lint` で自動検査
       - スタイル（`className` 混入、`[var(--th-*)]` 生参照）— `npm run lint` で自動検査
       - スタイル棚卸し（色直書き・Tailwind 任意値 `[...]`）— `git grep` で全件走査し、トークン化すべき不要な直書き・任意値がないか確認する
         - `git grep -n -E "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(" -- src ':!*.test.ts' ':!*.test.tsx' ':!src/index.css'`
         - `git grep -n -E "(text|bg|border|ring|shadow|z|rounded|w|h|min-w|max-w|min-h|max-h|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|inset|top|left|right|bottom|translate-[xy]|backdrop-blur)-\[[^]]+\]" -- src ':!*.test.ts' ':!*.test.tsx'`
       - E2E 規約（`locator('.xxx')`、DOM 構造依存セレクタ）— `npm run lint`（警告）および `git grep -n -E "locator\(" -- e2e` で確認する
     - **毎バージョン（PATCH 含む）— 変更差分の意味点検**:
       - 変更差分のスタイル記述（TSX の `class` および CSS）を点検し、UI セマンティクス・重複クラス列・抽象化（`@theme` トークンや UI プリミティブ化）の妥当性を確認する。
       - 変更箇所が `AGENTS.md` の規約および既存モジュールと同等の責務分離・フレームワーク慣用法に沿っているか（既存の設計方針から外れた書き方が混入していないか。仕様・処理の変更により既存方針が妥当でなくなった場合を除く）を確認する。
     - **MINOR リリース時（`vX.Y.0`）— 意味的な全体監査**: 既存コード全体を対象に以下を棚卸し監査する。
       - `aria-*` / `aria-label` の適切さ、2値/3状態の使い分け
       - 重複した長大なクラス列の UI プリミティブ化要否
       - 概念命名の境界（`Note` / `Card`）や `App.tsx` の責務肥大化
       - 日英文章中の UI 概念名の英語統一
   - 必要に応じてリファクタリングおよび単体テスト（`src/**/*.test.ts`）の整備を行う。
   - **テスト形骸化監査**:
     - 毎バージョン（PATCH 含む）: 当該バージョンで追加・変更した単体テストおよび E2E テストを対象に、弱いアサーション・存在しない UI ラベルへの `toBeHidden()`・`if` 分岐による検証スキップ・エラー握りつぶし等の「テストを通すためだけの形骸化」がないか点検する。
     - MINOR リリース時（`vX.Y.0`）: 既存を含む全テストファイル（`src/**/*.test.ts`, `scripts/**/*.test.ts`, `e2e/*.spec.ts`）を対象に同様の棚卸し監査を実施する（UI 文言変更や仕様変更に追従できていない既存テストの検出を目的とする）。
2. **ビルド・テスト・lint・フォーマット・脆弱性チェックの実行（1 回目）**
   - 以下をすべて実行し、エラーおよび既知脆弱性がないことを確認する。
     - `npm run verify`（`npm run format:check`・`npm run lint`・`npm test`・`npm run build`・`npm run check:web-bundle` を一括実行。各タスクで実施済みでも、全体確認として必ず実行する。整形差分がある場合は `npx prettier --write .` で整形する）
     - `npm run check:tauri-bundle`（Tauri ビルドを `dist-tauri/` へ出力し、Web 専用コード・文言の混入がないことを確認する。手順 5 では通常不要）
     - `npx playwright test --project=blink`（`npm run build` 後の `dist/` に対して E2E フルスイートを実行し、CI と同条件で回帰を確認する）
     - `npm audit`（脆弱性が検出された場合は `npm audit --omit=dev` で配布物への影響有無を切り分け、対応可否を確認する。即時対応しないものはバックログ化する）
     - `npm outdated`（**MINOR リリース時（`vX.Y.0`）のみ**実行し、更新状況を確認する。アップデートするかどうかは結果を見て都度判断し、必要なら別タスクまたはバックログ化する）
3. **コード確認・整備のコミット作成**
   - 手順 1 で変更が発生した場合のみ、関連変更をステージしてコミットを作成する（変更がなければスキップする）。
4. **ドキュメント・サンプルデータの反映**
   - 各タスクで個別更新しなかった分を含め、当該バージョン全体の追加・更新内容から反映すべき事項を一括確認し、必要に応じて以下を更新する。リリース時は `package.json`・`src-tauri/tauri.conf.json`・`src-tauri/Cargo.toml`・`src-tauri/Cargo.lock` の 4 ファイルのバージョン整合を必須作業として確認・更新する（`src-tauri/Cargo.lock` は `cargo update --workspace --manifest-path src-tauri/Cargo.toml` 等で同期させる）。
     - `README.adoc` / `README_ja.adoc`
     - `docs/assets/readme-hero.webp`（UI 表現が変わっている更新があった場合、`npm run screenshot:readme` を実行して再作成する。`npm run build` 後の `dist/` を `vite preview` で配信して撮影・合成するため、生成後は画像を表示確認し、テキスト抽象化バー・`/` 境界・アイコン色・折り返しに加え、デバイス枠・ベゼル・シャドウ・オーバーラップ位置・透過背景が崩れていないか点検する）
     - `docs/design_spec.md`
     - `src/repositories/sampleData.ts`
       - **毎バージョン（PATCH 含む）**: 当該バージョンの仕様・UI 変更（キーバインド、画面配置、挙動等）との齟齬がないか確認し、該当箇所を更新する。更新時は `src/hooks/useGlobalShortcuts.ts`・`src/domain/markdown.ts`・実 UI ラベルとの一致、および 256 文字制限・`next_note_ids` 整合性を確認する。また、`localNoteRepository.test.ts` や `e2e/`（`helpers.ts` 等）が直接参照する見出し文字列（例: `'fragmenta Core Concepts'` / `'fragmenta の基本概念'`）を変更する場合は該当テストも同時に追従する。
       - **MINOR リリース時（`vX.Y.0`）**: 差分反映にとどめず、マニュアル全体としてカード構成・Chain の通し方・Pinned の役割・中核機能の網羅性・他 UI（`?` モーダル等）との二重管理に歪みがないか評価し、構成レベルの見直しが必要と判断した場合はその場で更新する。
5. **ビルド・テスト・lint・フォーマットの実行（2 回目）**
   - 手順 4 の更新（特にサンプルデータの変更等）を含めて問題がないか確認するため、以下をすべて再実行する。
     - `npm run verify`（`npm run format:check`・`npm run lint`・`npm test`・`npm run build`・`npm run check:web-bundle` を一括実行）
     - 手順 4 で `src/` 配下（`sampleData.ts` 等）を変更した場合は `npx playwright test --project=blink` も再実行する
6. **ドキュメント更新のコミット作成**
   - 手順 4 で変更が発生した場合のみ、関連変更をステージしてコミットを作成する（変更がなければスキップする）。
