# Task 04: GitLab CI におけるテスト・型チェック・ビルド検証の追加

## 目的

`.gitlab-ci.yml` に `test` ステージの宣言があるものの `secret_detection` ジョブしか定義されておらず、単体テスト・TypeScript 型チェック・本番ビルドの自動検証が CI 上で実行されていないため、基本検証ジョブを追加する。

## 要件・仕様

- **CI ジョブの追加（`.gitlab-ci.yml`）**
  - `test` ステージに Node.js イメージを用いたジョブを追加し、`npm ci`、`npm test`、`npm run build`（`tsc -b && vite build`）を実行する。
  - `node_modules`（または npm キャッシュ）を `package-lock.json` キーでキャッシュする。
- **実行条件（CI 分数節約）**
  - `rules` でデフォルトブランチ（`main`：`CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH`）のみに実行を限定する。
  - ソースや設定に影響しないドキュメントのみの変更時（`docs/**`, `README.adoc`, `LICENSE` のみ）はスキップするよう `changes` 等で除外する。
- **ローカル検証**
  - CI と同等のコマンド（`npm test`、`npm run build`）がローカル環境でエラーなく通ることを確認する。

## 完了条件

- `.gitlab-ci.yml` にテスト・ビルド検証ジョブが定義され、構文上問題がないこと。
- `npm test` および `npm run build` がローカルでパスすること。
