# Task 01: 公開配信・リードオンリー状態における操作境界と表示仕様の統一

## 目的

認証済みの編集可能状態と未認証の公開閲覧専用状態（`VITE_STORAGE_MODE=remote` かつ `s3PublicUrl` または公開 GitLab リポジトリからの読み取り）の境界において、保存先判定・権限判定・編集系操作の抑止・閲覧用表示設定が一貫して振る舞う状態を確立する。

## 要件・仕様

- **公開状態・保存先境界の整理**
  - ビルド時環境変数（`VITE_STORAGE_MODE`, `VITE_STORAGE_PROVIDER`, `VITE_GITLAB_*`, `VITE_S3_PUBLIC_URL`）とローカル保存設定（`localStorage`）の関係を整理し、現在どの保存先・権限状態（ローカル / 認証済みリモート / 未認証公開リードオンリー）で動作しているかの判定ロジックを明確化する。
  - ビルド時公開設定（`VITE_STORAGE_MODE=remote`）と異なる設定が `localStorage` に残っている競合状態を検知した場合は、専用の競合検知ダイアログを表示し、ローカルデータを ZIP エクスポートして退避できるボタンを配置した上で、ダイアログを閉じたら `remote` 表示へ切り替える。
  - 公開配信は `workspaces.json` と `data/<id>.json` の複数ワークスペース構成を前提とする。
- **リードオンリー状態における操作抑止と許可範囲**
  - データ内容を変更しない操作（検索・フィルタ・デッキ適用・一時的なソート／レイアウト切り替え・単一ワークスペース JSON エクスポート）のみを許可する。
  - 編集・構造変更系操作（新規作成・編集・削除・ピン留め・一括選択・並び替え・インポート・ZIP エクスポート・設定変更等）および [src/hooks/useGlobalShortcuts.ts](../../../../src/hooks/useGlobalShortcuts.ts) の該当キーボードショートカットは一貫して抑止・非表示化する。
- **公開閲覧時の表示仕様**
  - [src/domain/noteDate.ts](../../../../src/domain/noteDate.ts) の `resolveWorkspaceDisplayPreferences` と `VITE_SHOW_NOTE_DATE`・`VITE_NOTE_DATE_FORMAT`・`VITE_READONLY_SORT_BY` のフォールバックが、リードオンリー状態のワークスペース切り替え時にも破綻なく適用されることを検証する。
- **テスト方針**
  - 未認証リードオンリー状態における操作境界（編集・ZIP エクスポート等の抑止と検索・フィルタ・JSON エクスポート許可）は、既存の [playwright.config.ts](../../../../playwright.config.ts) 上で `addInitScript`（`localStorage` 公開設定）＋ `page.route` モックを用いて E2E テストを追加する。
  - ビルド時環境変数（`VITE_STORAGE_MODE=remote`）と `localStorage` の衝突検知ロジック・ZIP 退避・設定切替は純粋 TypeScript 層の単体テストと公開ビルド時の手動確認で担保し、別ビルド用 E2E サーバーの常設は行わない。

## 完了条件

- リードオンリー状態における全 UI 操作・ショートカットの可否が仕様通り統一され、意図しない変更やエラー通知が発生しないこと。
- 公開配信・リードオンリー状態の境界判定および表示設定の単体テスト・E2E テストがパスすること。
- `npm test` および `npm run build` がパスすること。
